/* ============================================================
   CASA VERA — scroll-through camera
   Native page scroll is mapped to a Z-translation of .world,
   moving the viewer forward through the stacked rooms.

   Geometry note: with CSS perspective P, the eye sits P pixels
   in FRONT of the screen plane. A wall isn't truly "passed"
   when the screen plane crosses it — only when the eye does
   (P px later). All culling below works in eye-space so rooms
   never pop out while still visible.
   ============================================================ */
(() => {
  const world = document.getElementById("world");
  const sway = document.querySelector(".sway");
  const space = document.querySelector(".scroll-space");
  const hero = document.getElementById("hero");
  const hint = document.getElementById("hint");
  const outro = document.getElementById("outro");
  const caption = document.getElementById("caption");
  const capKicker = document.getElementById("capKicker");
  const capName = document.getElementById("capName");
  const capDesc = document.getElementById("capDesc");
  const rail = document.getElementById("rail");
  const railFill = document.getElementById("railFill");
  const plan = document.getElementById("plan");
  const planSvg = document.getElementById("planSvg");

  const rooms = [...document.querySelectorAll(".room")];
  const hazes = rooms.map(r => r.querySelector(".haze"));
  const backs = rooms.map(r => r.querySelector(".back"));
  const N = rooms.length;

  const rootStyle = getComputedStyle(document.documentElement);
  const DEPTH = parseFloat(rootStyle.getPropertyValue("--depth")) || 1700;
  const P = parseFloat(rootStyle.getPropertyValue("--perspective")) || 950;

  // total camera travel: walk to ~2/3 into the final room
  const TRAVEL = (N - 1) * DEPTH + DEPTH * 0.62;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = reduceMotion ? 1 : 0.08;

  let cam = 0;          // current camera Z (lerped)
  let camTarget = 0;
  let swayX = 0, swayY = 0, swayTX = 0, swayTY = 0;
  let activeIdx = -1;
  let scrollable = 1;
  let backCullD = -700; // eye-space distance at which a doorframe has left the viewport

  // free-standing props & pendants: fade them out as they sweep past
  // the camera instead of letting them blow up across the screen
  const props = rooms.flatMap((room, i) =>
    [...room.querySelectorAll(".prop, .pendant")].map(el => ({
      el,
      roomIdx: i,
      z: i * DEPTH - parseFloat(el.style.getPropertyValue("--pz") || "-600"),
      lastO: -1
    }))
  );

  /* ---------- layout ---------- */
  function layout() {
    // scroll length: ~150vh of scrolling per room
    const h = Math.round(innerHeight * (N * 1.5 + 1));
    space.style.height = h + "px";
    scrollable = h - innerHeight;
    camTarget = (scrollY / scrollable) * TRAVEL;

    // screen X where the doorframe's inner area ends, in eye-space:
    // the frame leaves the viewport once its projected half-width
    // exceeds the screen's half-width
    const doorW = innerWidth <= 760 ? innerWidth * 0.64 : Math.min(innerWidth * 0.42, 460);
    const frameHalf = doorW / 2 + 35;           // frame border + margin
    const halfW = innerWidth / 2;
    backCullD = Math.min(-60, -P * (1 - frameHalf / halfW) - 60);
  }
  layout();
  addEventListener("resize", layout);

  /* ---------- navigation ---------- */
  function goToRoom(i) {
    i = Math.max(0, Math.min(N - 1, i));
    const z = i === 0 ? 0 : i * DEPTH + DEPTH * 0.3;
    scrollTo({ top: (z / TRAVEL) * scrollable, behavior: "smooth" });
  }

  rooms.forEach((room, i) => {
    const dot = document.createElement("button");
    dot.className = "rail-dot";
    dot.setAttribute("data-label", room.dataset.name);
    dot.setAttribute("aria-label", `Go to ${room.dataset.name}`);
    dot.addEventListener("click", () => goToRoom(i));
    rail.appendChild(dot);
  });
  const dots = [...rail.querySelectorAll(".rail-dot")];

  document.getElementById("restart").addEventListener("click", () => {
    scrollTo({ top: 0, behavior: "smooth" });
  });

  addEventListener("keydown", e => {
    if (e.key === "ArrowRight") goToRoom(activeIdx + 1);
    if (e.key === "ArrowLeft") goToRoom(activeIdx - 1);
  });

  /* ---------- blueprint mini-map ---------- */
  const SVG = "http://www.w3.org/2000/svg";
  const PRW = 36, PRH = 30, PY = 8, PX = 2, GAP = 5;
  const planFills = [];
  let viewerDot;
  {
    const midY = PY + PRH / 2;
    rooms.forEach((room, i) => {
      const x0 = PX + i * PRW, x1 = x0 + PRW;
      const lastWall = i === N - 1;

      // walls, with door gaps cut into shared walls (and the entry)
      let d = `M ${x0} ${PY} H ${x1}`;
      d += lastWall
        ? ` V ${PY + PRH}`
        : ` V ${midY - GAP} M ${x1} ${midY + GAP} V ${PY + PRH}`;
      d += ` M ${x1} ${PY + PRH} H ${x0}`;
      // left wall always has an opening: shared door, or the entry on room 0
      d += ` V ${midY + GAP} M ${x0} ${midY - GAP} V ${PY}`;
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", d);
      path.setAttribute("class", "plan-wall");
      planSvg.appendChild(path);

      const fill = document.createElementNS(SVG, "rect");
      fill.setAttribute("x", x0 + 1.5); fill.setAttribute("y", PY + 1.5);
      fill.setAttribute("width", PRW - 3); fill.setAttribute("height", PRH - 3);
      fill.setAttribute("class", "plan-fill");
      planSvg.appendChild(fill);
      planFills.push(fill);

      const hit = document.createElementNS(SVG, "rect");
      hit.setAttribute("x", x0); hit.setAttribute("y", PY);
      hit.setAttribute("width", PRW); hit.setAttribute("height", PRH);
      hit.setAttribute("class", "plan-hit");
      const title = document.createElementNS(SVG, "title");
      title.textContent = room.dataset.name;
      hit.appendChild(title);
      hit.addEventListener("click", () => goToRoom(i));
      planSvg.appendChild(hit);
    });

    viewerDot = document.createElementNS(SVG, "circle");
    viewerDot.setAttribute("cy", midY);
    viewerDot.setAttribute("cx", PX + 2);
    viewerDot.setAttribute("r", 3.2);
    viewerDot.setAttribute("class", "viewer");
    planSvg.appendChild(viewerDot);
  }

  /* ---------- input ---------- */
  addEventListener("scroll", () => {
    camTarget = (scrollY / scrollable) * TRAVEL;
  }, { passive: true });

  addEventListener("mousemove", e => {
    swayTX = (e.clientX / innerWidth - 0.5) * 2;   // -1..1
    swayTY = (e.clientY / innerHeight - 0.5) * 2;
  });

  /* ---------- caption swap ---------- */
  let swapTimer = null;
  function setCaption(i) {
    const r = rooms[i];
    caption.classList.add("swap");
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      capKicker.innerHTML = r.dataset.kicker;
      capName.textContent = r.dataset.name;
      capDesc.textContent = r.dataset.desc;
      caption.classList.remove("swap");
    }, 300);
  }

  /* ---------- frame loop ---------- */
  const clamp01 = v => Math.max(0, Math.min(1, v));

  function frame() {
    cam += (camTarget - cam) * EASE;
    if (Math.abs(camTarget - cam) < 0.05) cam = camTarget;

    world.style.transform = `translateZ(${cam.toFixed(2)}px)`;

    // gentle look-around with the mouse
    if (!reduceMotion) {
      swayX += (swayTX - swayX) * 0.05;
      swayY += (swayTY - swayY) * 0.05;
      sway.style.transform =
        `rotateY(${(swayX * 1.6).toFixed(3)}deg) rotateX(${(-swayY * 1.1).toFixed(3)}deg)`;
    }

    // per-room: cull in eye-space, drive doorway haze
    for (let i = 0; i < N; i++) {
      const front = i * DEPTH - cam;           // dist to room's front plane
      const dBack = (i + 1) * DEPTH - cam;     // dist to room's back wall
      // hidden only when fully behind the eye (-P), or too far ahead
      const hidden = dBack < -(P - 20) || front > DEPTH * 3.4;
      rooms[i].style.visibility = hidden ? "hidden" : "visible";
      if (hidden) continue;

      // back wall: hide once its doorframe has slid off the viewport
      backs[i].style.visibility = dBack < backCullD ? "hidden" : "visible";

      const h = hazes[i];
      if (h) {
        const o = i === 0 ? 0 : clamp01(front / (DEPTH * 2.4)) * 0.95;
        h.style.opacity = front > 2 ? o.toFixed(3) : "0";
      }
    }

    // props: fade out as they sweep past the camera
    for (const p of props) {
      const d = p.z - cam;
      const o = d >= -450 ? 1 : clamp01((d + 700) / 250);
      if (Math.abs(o - p.lastO) > 0.01) {
        p.el.style.opacity = o.toFixed(3);
        p.lastO = o;
      }
    }

    // active room (switch as the next doorway starts to dominate)
    const idx = Math.max(0, Math.min(N - 1, Math.floor((cam + DEPTH * 0.25) / DEPTH)));
    if (idx !== activeIdx) {
      activeIdx = idx;
      setCaption(idx);
      dots.forEach((d, i) => d.classList.toggle("active", i === idx));
      planFills.forEach((f, i) => f.classList.toggle("active", i === idx));
    }

    // hero + hint fade out as you start walking
    const heroFade = clamp01(1 - cam / (DEPTH * 0.4));
    hero.style.opacity = heroFade.toFixed(3);
    hero.style.transform = `translateY(${(-(1 - heroFade) * 60).toFixed(1)}px)`;
    hint.style.opacity = heroFade.toFixed(3);

    // outro fade in near the end of travel
    const o = clamp01((cam - (TRAVEL - DEPTH * 0.35)) / (DEPTH * 0.3));
    outro.style.opacity = o.toFixed(3);
    outro.style.pointerEvents = o > 0.6 ? "auto" : "none";
    plan.style.opacity = (1 - o).toFixed(3);
    rail.style.opacity = (1 - o).toFixed(3);

    // caption visible while walking, hidden during hero & outro
    const capVisible = cam > DEPTH * 0.32 && o < 0.4;
    caption.classList.toggle("show", capVisible);

    railFill.style.height = (clamp01(cam / TRAVEL) * 100).toFixed(2) + "%";

    // mini-map viewer position
    const t = clamp01(cam / (N * DEPTH));
    viewerDot.setAttribute("cx", (PX + 2 + t * (N * PRW - 4)).toFixed(1));

    requestAnimationFrame(frame);
  }

  // initialize caption content & start
  setCaption(0);
  activeIdx = 0;
  dots[0].classList.add("active");
  planFills[0].classList.add("active");
  camTarget = (scrollY / scrollable) * TRAVEL;
  cam = camTarget;
  requestAnimationFrame(frame);
})();
