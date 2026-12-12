/* The pattern behind the page: faint lines on a fixed canvas, in the colour --pattern, drawn once for each size
   of the window. Both drawings are computed, not sketched.

   wave  Five plane waves of one wavelength, 72 degrees apart and in phase at one point, added up; the lines are
         level lines of the sum. Its spectrum is ten points on one ring, so the field is an eigenfunction of the
         Laplacian. It has ten-fold symmetry about that point and no period: the order of a quasicrystal.

   geo   A curved surface, given by the metric g = exp(2 phi) (dx^2 + dy^2) on the page. One family of lines are
         geodesics that leave a straight line at right angles; the other are the curves at equal distance from
         that line, which cross the geodesics at right angles (Gauss's lemma). Where the curvature
         K = -exp(-2 phi) Laplace(phi) is positive the geodesics converge, where it is negative they spread. */
(function () {
	var canvas = document.getElementById('bg');
	if (!canvas || !canvas.getContext) return;
	var ctx = canvas.getContext('2d'), root = document.documentElement;
	var home = /(^|\s)home(\s|$)/.test(document.body.className);
	var pick = /[?&]bg=(wave|geo|none)/.exec(location.search);
	var kind = pick ? pick[1] : 'geo';
	var W = 0, H = 0;

	/* ---------- wave ---------- */

	function wave() {
		var N = 5, lambda = Math.max(50, Math.min(68, W * 0.047)), k = 2 * Math.PI / lambda;
		var cx = W > 1100 ? W / 2 + 490 + (W / 2 - 490) * 0.45 : W * 0.84, cy = 190;
		var kx = [], ky = [], j;
		for (j = 0; j < N; j++) { kx.push(k * Math.cos(Math.PI / 2 + 2 * Math.PI * j / N)); ky.push(k * Math.sin(Math.PI / 2 + 2 * Math.PI * j / N)); }
		var g = 4, nx = Math.ceil(W / g) + 1, ny = Math.ceil(H / g) + 1, f = new Float32Array(nx * ny), x, y, v;
		for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) {
			v = 0;
			for (j = 0; j < N; j++) v += Math.cos(kx[j] * (x * g - cx) + ky[j] * (y * g - cy));
			f[y * nx + x] = v;
		}
		/* two levels: the upper one rings the crests, the lower one joins them into the stars and decagons */
		contour(f, nx, ny, g, 1.2);
		contour(f, nx, ny, g, 3.0);
	}

	/* the level line f = c of a field sampled on a grid, as short straight pieces (marching squares) */
	function contour(f, nx, ny, g, c) {
		var x, y, a, b, d, e, n, px, py;
		ctx.beginPath();
		for (y = 0; y < ny - 1; y++) for (x = 0; x < nx - 1; x++) {
			a = f[y * nx + x] - c; b = f[y * nx + x + 1] - c; e = f[(y + 1) * nx + x] - c; d = f[(y + 1) * nx + x + 1] - c;
			n = 0; px = []; py = [];
			if (a * b < 0) { px.push(x + a / (a - b)); py.push(y); }
			if (b * d < 0) { px.push(x + 1); py.push(y + b / (b - d)); }
			if (e * d < 0) { px.push(x + e / (e - d)); py.push(y + 1); }
			if (a * e < 0) { px.push(x); py.push(y + a / (a - e)); }
			for (n = 0; n + 1 < px.length; n += 2) { ctx.moveTo(px[n] * g, py[n] * g); ctx.lineTo(px[n + 1] * g, py[n + 1] * g); }
		}
		ctx.stroke();
	}

	/* ---------- geo ---------- */

	function geo() {
		/* phi is a sum of broad bumps: positive ones are hills (K > 0 at the top), negative ones saddles (K < 0) */
		var Y = Math.max(window.screen && screen.height || 0, H), S = Math.max(W, 700);
		var B = [[0.07 * W, 0.27 * Y, 0.100 * S, 0.34], [0.11 * W, 0.80 * Y, 0.105 * S, -0.32], [0.94 * W, 0.24 * Y, 0.105 * S, -0.32],
			[0.90 * W, 0.74 * Y, 0.100 * S, 0.34], [0.46 * W, 0.52 * Y, 0.120 * S, 0.10]];
		var o = [0, 0, 0];
		function phi(x, y) {
			var p = 0, gx = 0, gy = 0, i, dx, dy, s2, w;
			for (i = 0; i < B.length; i++) {
				dx = x - B[i][0]; dy = y - B[i][1]; s2 = B[i][2] * B[i][2];
				w = B[i][3] * Math.exp(-(dx * dx + dy * dy) / (2 * s2));
				p += w; gx -= w * dx / s2; gy -= w * dy / s2;
			}
			o[0] = p; o[1] = gx; o[2] = gy;
		}
		/* a geodesic of exp(2 phi)(dx^2 + dy^2), by Euclidean arc length s, with unit tangent T:
		   dT/ds = grad(phi) - (grad(phi) . T) T, and its length in the metric grows as exp(phi) ds */
		function rhs(x, y, tx, ty, r) {
			phi(x, y);
			var dot = o[1] * tx + o[2] * ty;
			r[0] = tx; r[1] = ty; r[2] = o[1] - dot * tx; r[3] = o[2] - dot * ty; r[4] = Math.exp(o[0]);
		}
		var D = Math.max(34, Math.min(50, W * 0.036)), FINE = 6, m = 3 * D, ds = 3, mid = W / 2;
		var k1 = [0, 0, 0, 0, 0], k2 = [0, 0, 0, 0, 0], k3 = [0, 0, 0, 0, 0], k4 = [0, 0, 0, 0, 0];
		function shoot(x, y, tx, show) {
			var ty = 0, l = 0, level = 1, at = [], n, steps = Math.ceil((W + 2 * m) / ds), nl, q, x1, y1;
			if (show) ctx.moveTo(x, y);
			for (n = 0; n < steps; n++) {
				rhs(x, y, tx, ty, k1);
				rhs(x + 0.5 * ds * k1[0], y + 0.5 * ds * k1[1], tx + 0.5 * ds * k1[2], ty + 0.5 * ds * k1[3], k2);
				rhs(x + 0.5 * ds * k2[0], y + 0.5 * ds * k2[1], tx + 0.5 * ds * k2[2], ty + 0.5 * ds * k2[3], k3);
				rhs(x + ds * k3[0], y + ds * k3[1], tx + ds * k3[2], ty + ds * k3[3], k4);
				x1 = x + ds / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); y1 = y + ds / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
				tx += ds / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]); ty += ds / 6 * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
				q = Math.sqrt(tx * tx + ty * ty); tx /= q; ty /= q;
				nl = l + ds / 6 * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]);
				/* where the length passes a multiple of D, the geodesic meets the next curve of equal distance */
				while (nl >= level * D) { q = (level * D - l) / (nl - l); at.push(x + q * (x1 - x), y + q * (y1 - y)); level++; }
				x = x1; y = y1; l = nl;
				if (show) ctx.lineTo(x, y);
				if (x > W + m || x < -m || y < -4 * m || y > H + 4 * m) break;
			}
			return at;
		}
		ctx.beginPath();
		/* the geodesics cross the middle line of the page at right angles, at equal distances along it, measured in
		   the metric; every sixth one is drawn, the ones between only carry the curves of equal distance */
		var side, rays, y0, len, next, idx, i, lv;
		for (side = -1; side <= 1; side += 2) {
			rays = []; y0 = -m; len = 0; next = 0; idx = 0;
			while (y0 < H + m) {
				phi(mid, y0); len += Math.exp(o[0]);
				if (len >= next) { rays.push(shoot(mid, y0, side, idx % FINE === 0)); next += D / FINE; idx++; }
				y0 += 1;
			}
			/* a curve of equal distance: the points at the same length on neighbouring geodesics, joined */
			for (i = 0; i + 1 < rays.length; i++) for (lv = 0; 2 * lv + 1 < rays[i].length && 2 * lv + 1 < rays[i + 1].length; lv++) {
				ctx.moveTo(rays[i][2 * lv], rays[i][2 * lv + 1]); ctx.lineTo(rays[i + 1][2 * lv], rays[i + 1][2 * lv + 1]);
			}
		}
		ctx.moveTo(mid, 0); ctx.lineTo(mid, H);
		ctx.stroke();
	}

	/* ---------- drawing ---------- */

	function draw() {
		var dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		W = w; H = h;
		canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, W, H);
		if (kind === 'none') return;
		ctx.strokeStyle = (window.getComputedStyle && getComputedStyle(root).getPropertyValue('--pattern').replace(/^\s+|\s+$/g, '')) || 'rgba(31, 70, 150, 0.17)';
		ctx.lineWidth = 1;
		if (kind === 'geo') geo(); else wave();
		ctx.globalCompositeOperation = 'destination-out';
		if (home) {
			/* on the landing page the lines are taken back under the scene and under the text beside it */
			var spot = window.sceneSpot, box = document.querySelector('.hero-in'), r, l = 1e9, t = 1e9, rt = -1e9, bt = -1e9, i;
			if (spot) soften(spot.x, spot.y, spot.rx * 1.45, spot.ry * 1.5, 0.8);
			if (box) {
				for (i = 0; i < box.children.length; i++) {
					r = box.children[i].getBoundingClientRect();
					l = Math.min(l, r.left); t = Math.min(t, r.top); rt = Math.max(rt, r.right); bt = Math.max(bt, r.bottom);
				}
				if (rt > l) soften((l + rt) / 2, (t + bt) / 2, (rt - l) * 0.85, (bt - t) * 0.95, 0.7);
			}
		} else {
			/* under the column of text the lines are taken back, so that they never compete with it */
			var c = W / 2, a = Math.max(0, (c - 560) / W), b = Math.max(0, (c - 450) / W), fade = ctx.createLinearGradient(0, 0, W, 0);
			fade.addColorStop(a, 'rgba(0,0,0,0)'); fade.addColorStop(b, 'rgba(0,0,0,0.62)');
			fade.addColorStop(1 - b, 'rgba(0,0,0,0.62)'); fade.addColorStop(1 - a, 'rgba(0,0,0,0)');
			ctx.fillStyle = fade; ctx.fillRect(0, 0, W, H);
		}
		ctx.globalCompositeOperation = 'source-over';
	}

	/* erase inside an ellipse: by k up to 0.55 of the way out, then less and less, nothing at its edge */
	function soften(x, y, rx, ry, k) {
		ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
		var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
		g.addColorStop(0, 'rgba(0,0,0,' + k + ')'); g.addColorStop(0.55, 'rgba(0,0,0,' + k + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
		ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
		ctx.restore();
	}

	var lastW = 0, lastH = 0, timer = 0;
	function redraw() {
		/* a phone changes the height of the window as its address bar slides away: nothing to redraw for that */
		if (canvas.clientWidth === lastW && canvas.clientHeight <= lastH) return;
		lastW = canvas.clientWidth; lastH = canvas.clientHeight;
		draw();
	}
	window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(redraw, 120); });
	/* the landing page moves its scene when the language changes or the fonts arrive, and the soft spots with it */
	if (window.MutationObserver) new MutationObserver(function () { setTimeout(draw, 0); }).observe(root, { attributes: true, attributeFilter: home ? ['data-theme', 'data-lang'] : ['data-theme'] });
	if (home && document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(draw, 0); });
	redraw();
})();
