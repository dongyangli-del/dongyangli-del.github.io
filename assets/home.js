/* Landing scene: a point cloud that morphs between a brain and a multimodal neural network.
 *
 * Cortex: FreeSurfer fsaverage5 pial surface with sulcal depth (as distributed with nilearn),
 * parcellated with the Desikan-Killiany atlas (Desikan et al., NeuroImage 2006; labels as
 * distributed with abagen). Thalamus: nuclei of the AAL3 atlas (Rolls et al., NeuroImage 2020). Basal ganglia
 * (caudate nucleus, putamen, external and internal pallidum, subthalamic nucleus): CIT168 atlas (Pauli et al.,
 * Scientific Data 2018). Both are in MNI152 space and are brought into the space of fsaverage the same way.
 * Cerebrum, thalamus and basal ganglia only.
 * The input pathways (vision, speech, language, touch) and the output pathways (action, decision) are
 * simplified textbook routes, not measured activations.
 */
(function () {
	'use strict';

	var canvas = document.getElementById('scene');
	var slider = document.getElementById('morph');
	var tip = document.getElementById('region');
	var root = document.documentElement;
	if (!canvas) return;
	var gl = canvas.getContext('webgl', { antialias: false, alpha: false });
	function fail(err) {
		root.classList.add('no-gl');
		if (err && window.console) console.error(err);
	}
	if (!gl) { fail(); return; }

	var REGIONS = [
		['', ''],
		['Banks of the superior temporal sulcus', '颞上沟后部'], ['Caudal anterior cingulate cortex', '尾侧前扣带回'],
		['Caudal middle frontal gyrus', '额中回尾部'], ['Cuneus', '楔叶'], ['Entorhinal cortex', '内嗅皮层'], ['Fusiform gyrus', '梭状回'],
		['Inferior parietal cortex', '顶下小叶（角回）'], ['Inferior temporal gyrus', '颞下回'], ['Isthmus of the cingulate gyrus', '扣带回峡部'],
		['Lateral occipital cortex', '外侧枕叶'], ['Lateral orbitofrontal cortex', '外侧眶额皮层'], ['Lingual gyrus', '舌回'],
		['Medial orbitofrontal cortex', '内侧眶额皮层'], ['Middle temporal gyrus', '颞中回'], ['Parahippocampal gyrus', '海马旁回'],
		['Paracentral lobule', '中央旁小叶'], ['Pars opercularis', '额下回岛盖部'], ['Pars orbitalis', '额下回眶部'],
		['Pars triangularis', '额下回三角部'], ['Pericalcarine cortex', '距状沟周围皮层'], ['Postcentral gyrus', '中央后回'],
		['Posterior cingulate cortex', '后扣带回'], ['Precentral gyrus', '中央前回'], ['Precuneus', '楔前叶'],
		['Rostral anterior cingulate cortex', '喙侧前扣带回'], ['Rostral middle frontal gyrus', '额中回喙部'], ['Superior frontal gyrus', '额上回'],
		['Superior parietal lobule', '顶上小叶'], ['Superior temporal gyrus', '颞上回'], ['Supramarginal gyrus', '缘上回'],
		['Frontal pole', '额极'], ['Temporal pole', '颞极'], ['Transverse temporal gyrus', '颞横回'], ['Insula', '岛叶'],
		/* thalamus, 35 and up */
		['Lateral geniculate nucleus (thalamus)', '外侧膝状体（丘脑）'], ['Medial geniculate nucleus (thalamus)', '内侧膝状体（丘脑）'],
		['Ventral posterior nucleus, VPL and VPM (thalamus)', '腹后核 VPL/VPM（丘脑）'], ['Pulvinar (thalamus)', '丘脑枕'],
		['Ventral lateral nucleus (thalamus)', '腹外侧核（丘脑）'], ['Mediodorsal nucleus (thalamus)', '背内侧核（丘脑）'],
		['Lateral posterior nucleus (thalamus)', '后外侧核（丘脑）'], ['', ''],
		/* basal ganglia, 43 and up */
		['Caudate nucleus', '尾状核'], ['Putamen', '壳核'], ['Globus pallidus, external segment', '苍白球外侧部'],
		['Globus pallidus, internal segment', '苍白球内侧部'], ['Subthalamic nucleus', '丘脑底核']
	];

	/* label: [order along the route, strength left, strength right] */
	var ROUTES = [
		/* vision: V1, then the ventral and dorsal streams */
		{ src: 20, map: { 20: [0, 1, 1], 4: [.12, 1, 1], 12: [.12, 1, 1], 10: [.28, 1, 1], 6: [.48, 1, 1], 8: [.58, .8, .8], 28: [.5, .8, .8], 7: [.6, .6, .6], 24: [.6, .5, .5], 15: [.7, .6, .6] } },
		/* speech, heard and understood: auditory cortex and superior temporal gyrus on both sides, then the left
		   language network. Ventral stream: superior temporal sulcus, middle temporal, anterior temporal (meaning).
		   Dorsal stream: supramarginal (sound to articulation). Both reach the left inferior frontal gyrus. */
		{ src: 33, map: { 33: [0, 1, 1], 29: [.15, 1, .9], 1: [.32, 1, .6], 14: [.45, 1, .4], 30: [.5, .6, .3], 32: [.68, .8, .3], 7: [.72, .6, 0], 19: [.86, 1, .3], 17: [.88, .8, .3], 18: [.92, .6, 0] } },
		/* language, as read: visual cortex, left fusiform, then the same left language network */
		{ src: 20, map: { 20: [0, .8, .8], 10: [.14, .9, .7], 6: [.32, 1, .35], 8: [.42, .6, 0], 7: [.5, 1, .3], 30: [.56, .8, .3], 14: [.66, .9, .3], 1: [.7, .6, 0], 29: [.74, .6, 0], 32: [.8, .6, 0], 19: [.88, 1, .3], 17: [.9, .8, 0], 18: [.93, .7, 0] } },
		/* touch, with pain, temperature and body position: primary somatosensory cortex on the postcentral gyrus
		   (its leg area is on the paracentral lobule), then the parietal association areas and the insula */
		{ src: 21, map: { 21: [0, 1, 1], 16: [.1, .6, .6], 30: [.42, .8, .8], 28: [.5, .8, .8], 34: [.66, .6, .6] } }
	];
	/* Both outputs begin where the input pathways converge on the prefrontal cortex: the decision is made there
	   (dorsolateral prefrontal, orbitofrontal, anterior cingulate), and the basal ganglia then select (see LOOPS). */
	var OUTPUTS = [
		/* action, the physical output: after the selection the thalamus releases the supplementary motor area (on the
		   superior frontal gyrus) and the premotor cortex, then the primary motor cortex on the precentral gyrus
		   (its leg area is on the paracentral lobule), which sends the command down the corticospinal tract */
		{ src: 26, map: { 26: [0, .6, .6], 11: [.03, .6, .6], 13: [.08, .4, .4], 25: [.1, .4, .4], 2: [.12, .4, .4], 27: [.62, .6, .6], 3: [.62, 1, 1], 23: [.76, 1, 1], 16: [.8, .6, .6] } },
		/* decision, reasoning and control: after the selection the thalamus returns the choice to the frontal lobe,
		   to the dorsolateral prefrontal cortex above all (see LOOPS) */
		{ src: 26, map: { 26: [0, 1, 1], 11: [.03, 1, 1], 13: [.08, .8, .8], 25: [.1, .8, .8], 2: [.12, .8, .8], 27: [.84, .8, .8], 18: [.9, .8, .8], 31: [.94, .8, .8] } },
		/* an action called off: the inferior frontal gyrus stops it through the subthalamic nucleus, and the motor
		   cortex stays silent. It takes the place of an action now and then. */
		{ src: 26, map: { 26: [0, .6, .6], 11: [.03, .6, .6], 13: [.08, .4, .4], 25: [.1, .4, .4], 2: [.12, .4, .4], 18: [.16, .8, .8] } }
	];
	var HALT = 2;
	/* Thalamus. Every input reaches the cortex through its relay nucleus; higher-order nuclei join in later.
	   For each input: [nucleus, when it fires (-1: before the cortex, else in the order of the route above), regions it
	   projects to, region it is driven from]. Which nucleus serves which cortex is textbook anatomy. */
	var LGN = 35, MGN = 36, VP = 37, PUL = 38, VL = 39, MD = 40, LP = 41, REST = 42, CAU = 43, PUT = 44, GPE = 45, GPI = 46, STN = 47;
	var RELAYS = [
		/* vision: lateral geniculate nucleus to V1; the pulvinar, driven from V1, to the higher visual and parietal areas (attention) */
		[[LGN, -1, [20]], [PUL, 0.14, [10, 28, 8], 20]],
		/* speech: medial geniculate nucleus to the auditory cortex; then, as what is heard is understood, the pulvinar,
		   driven from the superior temporal gyrus, with the temporal association areas, and the ventral lateral and
		   mediodorsal nuclei with the inferior frontal gyrus */
		[[MGN, -1, [33, 29]], [PUL, 0.25, [14, 32], 29], [VL, 0.76, [19]], [MD, 0.78, [18]]],
		/* language, as read: lateral geniculate nucleus to V1; then the pulvinar with the temporal language areas,
		   the ventral lateral and mediodorsal nuclei with the inferior frontal gyrus */
		[[LGN, -1, [20]], [PUL, 0.55, [14, 29]], [VL, 0.78, [19]], [MD, 0.78, [18]]],
		/* touch: ventral posterior nucleus to the primary somatosensory cortex; then the lateral posterior nucleus,
		   driven from there, to the superior parietal lobule */
		[[VP, -1, [21]], [LP, 0.3, [28], 21]]
	];
	/* Action selection: the loops from the cortex through the basal ganglia and the thalamus back to the cortex.
	   The internal pallidum holds the thalamus down at rest. Three pathways act on it:
	   direct        striatum -| internal pallidum -| thalamus: the thalamus is released, the choice goes through;
	   indirect      striatum -| external pallidum -| subthalamic nucleus -> internal pallidum -| thalamus: a brake;
	   hyperdirect   cortex -> subthalamic nucleus -> internal pallidum -| thalamus: a fast stop.
	   (-> excites, -| inhibits.) An inhibitory fibre, and a nucleus that is held down, are drawn as open rings.
	   The action takes the direct pathway of the motor loop (putamen, ventral lateral nucleus). The decision runs in
	   the prefrontal loop (caudate nucleus, mediodorsal nucleus): first the indirect pathway brakes, then the direct
	   pathway lets the choice through; the two start from two populations of cells mixed within the striatum, so
	   half of the points of a nucleus answer to each. An action called off takes the hyperdirect pathway.
	   For each output:
	   events   name: [nucleus, when, 1 active or 0 held down, which half of its points (all if left out)]
	   cortex   [event, regions wired to its nucleus, when the pulse is at the cortex relative to the event (if left
	            out, when the region itself lights: a region lights once in a wave, so where the loop closes on a
	            region that is already lit, only the pulse along the fibres shows it)]
	   chains   [from event, to event, 1 excitatory or 0 inhibitory] */
	var LOOPS = [
		{ events: { put: [PUT, 0.26, 1], gpi: [GPI, 0.38, 0], vl: [VL, 0.50, 1] },
			cortex: [['put', [26, 11]], ['vl', [27, 3, 23]]],
			chains: [['put', 'gpi', 0], ['gpi', 'vl', 0]] },
		{ events: { d2: [CAU, 0.18, 1, 0], gpe: [GPE, 0.26, 0], stn: [STN, 0.34, 1], brake: [GPI, 0.42, 1, 0], held: [MD, 0.50, 0, 0],
				d1: [CAU, 0.50, 1, 1], gpi: [GPI, 0.58, 0, 1], md: [MD, 0.66, 1, 1] },
			cortex: [['d2', [26, 11, 13]], ['d1', [26, 11, 13], -0.10], ['md', [27]], ['md', [26], 0.14]],
			chains: [['d2', 'gpe', 0], ['gpe', 'stn', 0], ['stn', 'brake', 1], ['brake', 'held', 0], ['d1', 'gpi', 0], ['gpi', 'md', 0]] },
		{ events: { put: [PUT, 0.24, 1], stn: [STN, 0.32, 1], gpi: [GPI, 0.40, 1], vl: [VL, 0.52, 0] },
			cortex: [['put', [26, 11]], ['stn', [18]]],
			chains: [['put', 'gpi', 0], ['stn', 'gpi', 1], ['gpi', 'vl', 0]] }
	];
	/* Where each input hands over to the prefrontal cortex: its strongest structural links from the regions it ends in.
	   [from, to, weight left, weight right] */
	var BRIDGES = [
		[[7, 26, 8.9, 9.6], [8, 26, 9.4, 0]],
		[[19, 26, 10.0, 10.2], [18, 11, 9.9, 10.1], [14, 26, 8.9, 9.4]],
		[[19, 26, 10.0, 10.2], [18, 11, 9.9, 10.1], [14, 26, 8.9, 9.4]],
		[[34, 11, 10.3, 10.6], [34, 26, 8.7, 8.3]]
	];
	/* How strongly the thalamus as a whole, the caudate nucleus and the putamen are wired to those regions, left and
	   right: the same group-average structural connectome as below (its subcortical part). It sets how many fibres are drawn. */
	var CAU_W = { 11: [9.6, 9.0], 13: [8.3, 8.8], 26: [10.6, 10.8] }, PUT_W = { 11: [9.5, 9.5], 26: [9.9, 9.9] };
	/* the pallidum (as a whole) with the caudate nucleus, with the putamen and with the thalamus (as a whole), from the
	   same connectome. It has no subthalamic nucleus: the fibres to and from it are a fixed few. */
	var GP_W = { 43: [10.4, 10.5], 44: [10.9, 10.9], 0: [9.1, 9.2] }, STN_W = { 18: [7.5, 7.5] };
	/* the output takes the second half of each wave: order 0..1 of an output is mapped onto this stretch of the wave */
	var OUT0 = 0.98, OUTK = 0.90;
	var THAL_W = { 3: [6.6, 0], 23: [9.6, 9.5], 26: [8.9, 9.4], 27: [10.1, 9.8], 8: [8.3, 8.5], 10: [9.0, 8.7], 14: [8.2, 8.6], 18: [7.0, 7.1], 19: [8.3, 7.8], 20: [7.7, 6.8], 21: [9.2, 9.2], 28: [9.4, 9.8], 29: [7.8, 7.5], 32: [7.7, 7.0], 33: [4.1, 4.1] };
	/* share of each wave that passes before the signal leaves the thalamus for the cortex */
	var RELAY = 0.18;
	var COLORS = [[0.93, 0.45, 0.06], [0.02, 0.58, 0.55], [0.55, 0.27, 0.85], [0.38, 0.65, 0.10]];
	var INPUTS = ROUTES.length;

	/* Structural connections between the atlas regions: the group-average connectome of healthy young adults from
	   the Human Connectome Project (diffusion tractography, log streamline counts), as distributed with the ENIGMA
	   Toolbox (Lariviere et al., Nature Methods 2021). Kept here: links of weight 8 and up within a hemisphere
	   (left, then right) and 9 and up between hemispheres. Three characters a link: the two regions
	   (A-Z, a-h for regions 1-34) and the rounded weight (hexadecimal). */
	var TRACTS = [
		'AG9ANaAcaAd9BV9BX9BY9BaaCG9CH9CN8CQaCU8CWbCZaCabDI8DJaDLaDTbDXaDbaEF9EO9Ef9Eh9FG9FHbFJbFLaFO9FZ8Fb9Ff8GHaGJbGNbGU8GW8GZ9GbcGc9GdaHJ9HL8HNbHQ9HS8HZ9Hf8IL9IO9IV9IXbIa9Ib8JLaJN9JTaJbaJc9Jh9KMaKRaKS9KY8KZ9KhaLO9LTaLX9Lb9Lh9MYaMa9Me9Mh9NQ9NS8NZ9NcaNdaNf8Nh8OX8PUaPVaPWaPX9PaaQSaQWaQZaQaaQhaRS9RZ9SZaShaTX9Tb9UWcUbaUdbUhaVXaVaaWZ9WabWb8Wd9WhaXZ8XaaXbaYaaZabZh9ab8ae8ah9bc9bdbbh9cdacf8cgachadg9dhafhagh9',
		'AG9ANaAc9Ad9BV9BX9BY9BabCGaCH9CQaCWbCZaCabCb8DJaDLaDTbDX9DbaEF9EO9Ef9Eh9FG9FHbFJbFLaFO9Fb9GHaGJaGNbGQ8GS8GU8GW9GZaGbcGcaGdbGh8HJ9HNbHf9IL9IO8IV9IXbIa9Ib8JLaJN9JTaJbbJc9Jh9KMaKRaKS9KY8KZ9Kc8Ke8KhbLO9LTbLX9Lb9Lh9MYaMaaMe9NS8NZ9NcaNdaNf9Nh9OX8PUaPVaPWaPX9PaaQSaQWaQZaQaaQhaRS9RZ9Rh8SZaSd8ShaTX8Tb9UWcUbaUdbUhaVXaVaaWZ9WabWb9Wd9WhaXaaXbaYaaZabZe8Zh8ab8ah9bc9bdabh9cdacf9cgachadg8dhafhagh9',
		'CCaCaaMMaPPbPWaUUaWPaWWaWa9XXaXbaZZaZaaaCaaW9aZaaadbX9bba'
	];

	/* ---------- helpers ---------- */

	var seed = 20261205;
	function rand() {
		seed |= 0; seed = seed + 0x6D2B79F5 | 0;
		var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	}
	function randDir() {
		var z = rand() * 2 - 1, a = rand() * 6.283185, r = Math.sqrt(1 - z * z);
		return [r * Math.cos(a), z, r * Math.sin(a)];
	}
	function smooth(a, b, x) {
		var t = Math.min(1, Math.max(0, (x - a) / (b - a)));
		return t * t * (3 - 2 * t);
	}
	function norm(v) {
		var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
		return [v[0] / l, v[1] / l, v[2] / l];
	}
	function dist(a, b) {
		var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2];
		return Math.sqrt(x * x + y * y + z * z);
	}

	fetch('./assets/brain.bin').then(function (r) {
		if (!r.ok) throw new Error('brain.bin ' + r.status);
		return r.arrayBuffer();
	}).then(start).catch(fail);

	function start(buf) {

	/* ---------- brain ---------- */
	/* x: left hemisphere (+) to right (-), y: up, z: front (+) to back (-) */

	var brain = []; /* {p, n, shade, label, edge, dim} */
	var deep = []; /* the thalamus: points inside the brain */
	var view = new DataView(buf), count = Math.floor(buf.byteLength / 12);
	for (var i = 0; i < count; i++) {
		var o = i * 12, flags = view.getUint8(o + 11);
		var p = [view.getInt16(o, true) / 16000, view.getInt16(o + 2, true) / 16000, view.getInt16(o + 4, true) / 16000];
		var n = norm([view.getInt8(o + 6), view.getInt8(o + 7), view.getInt8(o + 8)]);
		var sh = smooth(0.40, 0.72, view.getUint8(o + 9) / 255);
		var lab = view.getUint8(o + 10), edge = flags & 1, dim = (flags >> 1) & 1;
		if (flags & 4) { deep.push({ p: p, n: n, label: lab }); continue; }
		brain.push({ p: p, n: n, shade: sh, label: lab, edge: edge, dim: dim, vert: 1 });
		if (dim) continue;
		/* the mesh is coarse: scatter two more points around each vertex, in the surface plane */
		var t1 = norm(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]]);
		var t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
		for (var c = 0; c < 2; c++) {
			var ang = rand() * 6.283185, rad = 0.019 * Math.sqrt(0.25 + 0.75 * rand());
			var cx = Math.cos(ang) * rad, sx = Math.sin(ang) * rad;
			brain.push({
				p: [p[0] + t1[0] * cx + t2[0] * sx, p[1] + t1[1] * cx + t2[1] * sx, p[2] + t1[2] * cx + t2[2] * sx],
				n: n, shade: Math.min(1, Math.max(0, sh + (rand() - 0.5) * 0.12)), label: lab, edge: 0, dim: 0
			});
		}
	}

	/* centre the cortex on its bounding box, so it turns about its middle and sits level with the text */
	var shift = [0, 0, 0];
	(function () {
		var lo = [9, 9, 9], hi = [-9, -9, -9];
		brain.forEach(function (b) { for (var k = 0; k < 3; k++) { if (b.p[k] < lo[k]) lo[k] = b.p[k]; if (b.p[k] > hi[k]) hi[k] = b.p[k]; } });
		for (var a = 0; a < 3; a++) shift[a] = (lo[a] + hi[a]) / 2;
		brain.concat(deep).forEach(function (b) { for (var k = 0; k < 3; k++) b.p[k] -= shift[k]; });
	})();

	/* hovering lifts one region of one hemisphere: its id, its centre, and for every point how far inside
	   the region it lies (0 at the border, 1 well inside), so the region swells from its middle */
	var RID_R = 64, SWELL = 0.14, centres = {};
	(function () {
		var cell = {}, deep = {}, own = null;
		function key(p, dx, dy, dz) { return (Math.floor(p[0] / SWELL) + dx) + ',' + (Math.floor(p[1] / SWELL) + dy) + ',' + (Math.floor(p[2] / SWELL) + dz); }
		brain.forEach(function (b) {
			b.rid = b.label + (b.p[0] > 0 ? 0 : RID_R);
			var c = centres[b.rid] || (centres[b.rid] = [0, 0, 0, 0]);
			c[0] += b.p[0]; c[1] += b.p[1]; c[2] += b.p[2]; c[3]++;
			if (b.vert) (cell[key(b.p, 0, 0, 0)] || (cell[key(b.p, 0, 0, 0)] = [])).push(b);
		});
		for (var id in centres) { var c = centres[id]; centres[id] = [c[0] / c[3], c[1] / c[3], c[2] / c[3]]; }
		brain.forEach(function (b) {
			if (!b.vert) return;
			var best = SWELL * SWELL, left = b.p[0] > 0;
			for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
				var list = cell[key(b.p, dx, dy, dz)];
				if (!list) continue;
				for (var i = 0; i < list.length; i++) {
					var o = list[i];
					if (o.rid === b.rid || (o.p[0] > 0) !== left) continue;
					var ex = o.p[0] - b.p[0], ey = o.p[1] - b.p[1], ez = o.p[2] - b.p[2], d2 = ex * ex + ey * ey + ez * ez;
					if (d2 < best) best = d2;
				}
			}
			b.dome = Math.sqrt(best);
			if (!(b.dome <= deep[b.rid])) deep[b.rid] = b.dome;
		});
		/* a narrow gyrus rises as much in its middle as a broad lobule does */
		brain.forEach(function (b) {
			if (!b.vert) { b.dome = own.dome; return; }
			own = b;
			var x = Math.min(1, b.dome / (0.85 * deep[b.rid]));
			b.dome = Math.sin(1.5708 * x);
		});
	})();

	/* response of every point to each input (0..3) and to each output (4: action, 5: decision, 6: action called off):
	   strength level (1..3) + order (0..1), or -1 */
	ROUTES.concat(OUTPUTS).forEach(function (route, m) {
		var cen = [[0, 0, 0, 0], [0, 0, 0, 0]];
		brain.forEach(function (b) {
			if (b.label !== route.src) return;
			var c = cen[b.p[0] > 0 ? 0 : 1];
			c[0] += b.p[0]; c[1] += b.p[1]; c[2] += b.p[2]; c[3]++;
		});
		brain.forEach(function (b) {
			var e = route.map[b.label], side = b.p[0] > 0 ? 0 : 1;
			if (!b.resp) b.resp = [-1, -1, -1, -1, -1, -1, -1];
			if (!e) return;
			var level = Math.round(e[1 + side] * 3);
			if (level < 1) return;
			var c = cen[side], d = c[3] ? dist(b.p, [c[0] / c[3], c[1] / c[3], c[2] / c[3]]) : 0;
			var u = 0.84 * e[0] + 0.14 * Math.min(1, d / 1.5) + 0.02 * rand();
			u = Math.min(0.99, Math.max(0, u));
			b.resp[m] = level + (m < INPUTS ? RELAY + (1 - RELAY) * u : u);
		});
	});

	/* ---------- connectome ---------- */
	/* one unit on the surface of each region, and the strongest structural links between them as arcs over the cortex,
	   drawn as the network's units and links are. A link carries the signal when both regions it joins are on the
	   active route. */

	(function () {
		var SHOW = 9.5, STEP = 0.012, units = {}, links = [], all = ROUTES.concat(OUTPUTS), k;
		/* where a region faces, and its outermost point near the line from its centre that way */
		var face = {};
		brain.forEach(function (b) {
			if (b.dim) return;
			var f = face[b.rid] || (face[b.rid] = [0, 0, 0]);
			f[0] += b.n[0]; f[1] += b.n[1]; f[2] += b.n[2];
		});
		var top = {};
		for (var fid in face) { face[fid] = norm(face[fid]); top[fid] = [-9, -9]; }
		brain.forEach(function (b) {
			var f = face[b.rid], c = centres[b.rid];
			if (!f || b.dim) return;
			var d = [b.p[0] - c[0], b.p[1] - c[1], b.p[2] - c[2]], along = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
			var off = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] - along * along, t = top[b.rid];
			if (off < 0.0064 && along > t[0]) t[0] = along;
			if (along > t[1]) t[1] = along;
		});
		function code(ch) { var c = ch.charCodeAt(0); return c < 91 ? c - 64 : c - 70; }
		function unit(label, side) {
			var id = label + side * RID_R;
			if (units[id] || !face[id]) return units[id];
			var c = centres[id], f = face[id], h = (top[id][0] > -9 ? top[id][0] : top[id][1]) + 0.02;
			var u = units[id] = { p: [c[0] + f[0] * h, c[1] + f[1] * h, c[2] + f[2] * h], n: f, label: label, side: side, r: [], used: 0 };
			all.forEach(function (route, m) {
				var e = route.map[label], level = e ? Math.round(e[1 + side] * 3) : 0, src = centres[route.src + side * RID_R];
				var at = level < 1 ? 0 : Math.min(0.99, 0.84 * e[0] + 0.14 * Math.min(1, dist(c, src) / 1.5));
				u.r.push(level < 1 ? null : { level: level, at: e[0], u: m < INPUTS ? RELAY + (1 - RELAY) * at : at });
			});
			return u;
		}
		TRACTS.forEach(function (str, g) {
			for (var i = 0; i < str.length; i += 3) {
				var a = unit(code(str[i]), g === 1 ? 1 : 0), b = unit(code(str[i + 1]), g === 0 ? 0 : 1);
				if (a && b) links.push({ a: a, b: b, w: parseInt(str[i + 2], 16), across: g === 2, show: 0 });
			}
		});
		/* shown: the strongest links, and for every region on a route its strongest link to a region the signal reached earlier */
		links.forEach(function (l) { if (l.w >= SHOW) l.show = 1; });
		for (var id in units) all.forEach(function (route, m) {
			var u = units[id], best = null;
			if (!u.r[m]) return;
			links.forEach(function (l) {
				var o = l.a === u ? l.b : l.b === u ? l.a : null;
				if (o && !l.across && o.r[m] && o.r[m].at < u.r[m].at && (!best || l.w > best.w)) best = l;
			});
			if (best) best.show = 1;
		});
		/* the link an input crosses to reach the prefrontal cortex: the signal leaves the last region of the input and
		   arrives as the output begins */
		BRIDGES.forEach(function (list, m) {
			list.forEach(function (br) {
				for (var side = 0; side < 2; side++) {
					var a = unit(br[0], side), b = unit(br[1], side), link = null;
					if (!br[2 + side] || !a || !b || !a.r[m]) continue;
					links.forEach(function (l) { if ((l.a === a && l.b === b) || (l.a === b && l.b === a)) link = l; });
					if (!link) links.push(link = { a: a, b: b, w: Math.round(br[2 + side]), across: false, show: 0 });
					link.show = 1;
					(link.over || (link.over = []))[m] = a;
				}
			});
		});
		function response(a, b, t) {
			var r = [-1, -1, -1, -1, -1, -1, -1];
			all.forEach(function (route, m) {
				var x = a.r[m], y = b.r[m];
				if (x && y) r[m] = Math.min(x.level, y.level) + x.u + (y.u - x.u) * t;
			});
			return r;
		}
		function crossing(l, t, r) {
			if (l.over) l.over.forEach(function (from, m) {
				var x = from.r[m];
				r[m] = x.level + x.u + (0.985 - x.u) * (from === l.a ? t : 1 - t);
			});
			return r;
		}
		var core = [[0, 0, 0, 0], [0, 0, 0, 0]];
		for (var cid in units) { var cu = centres[cid], cc = core[units[cid].side]; cc[0] += cu[0]; cc[1] += cu[1]; cc[2] += cu[2]; cc[3]++; }
		links.forEach(function (l) {
			if (!l.show) return;
			l.a.used = l.b.used = 1;
			var A = l.a.p, B = l.b.p, len = dist(A, B), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], C = [], out;
			if (l.across) C = [0, 0.10 + 0.5 * M[1], 0.6 * M[2]]; /* through the corpus callosum */
			else {
				/* an arc that clears the curve of the cortex between the two regions */
				var c = core[l.a.side];
				out = [l.a.n[0] + l.b.n[0], l.a.n[1] + l.b.n[1], l.a.n[2] + l.b.n[2]];
				if (out[0] * out[0] + out[1] * out[1] + out[2] * out[2] < 0.5) out = [M[0] - c[0] / c[3], M[1] - c[1] / c[3], M[2] - c[2] / c[3]];
				out = norm(out);
				for (k = 0; k < 3; k++) C[k] = M[k] + out[k] * Math.min(0.24, 0.06 + 0.36 * len * len);
			}
			var n = Math.max(5, Math.round((len + dist(A, C) + dist(C, B)) / 2 / STEP));
			for (var j = 0; j < n; j++) {
				var t = 0.03 + 0.94 * (j + 0.2 + rand() * 0.6) / n, s = 1 - t, p = [];
				for (k = 0; k < 3; k++) p[k] = s * s * A[k] + 2 * s * t * C[k] + t * t * B[k];
				brain.push({ p: p, n: [0, 0, 0], shade: 0.1 * (l.w - 8), label: 0, edge: 0, dim: 0, wire: 1, rid: -1, dome: 0, resp: crossing(l, t, response(l.a, l.b, t)) });
			}
		});
		for (var uid in units) {
			var un = units[uid];
			if (un.used) brain.push({ p: un.p, n: un.n, shade: 0.95, label: un.label, edge: 0, dim: 0, wire: 1, rid: +uid, dome: 1, resp: response(un, un, 0) });
		}
	})();

	/* ---------- thalamus and basal ganglia ---------- */
	/* The nuclei lie deep inside and are drawn through the cortex. On the way in, a relay nucleus fires first and its
	   fibres carry the signal out to the cortex; a higher-order nucleus fires when the route reaches the areas it works
	   with. On the way out, the prefrontal cortex drives the striatum, which acts through the pallidum and the thalamus
	   on the frontal cortex. */

	(function () {
		var STEP = 0.012, SLOTS = INPUTS + OUTPUTS.length, group = {}, area = {}, fire = {}, strands = {}, k;
		function none() { var r = []; for (var i = 0; i < SLOTS; i++) r.push(-1); return r; }
		deep.forEach(function (d) {
			d.side = d.p[0] > 0 ? 0 : 1; d.rid = d.label + d.side * RID_R; d.half = rand() < 0.5 ? 0 : 1;
			(group[d.rid] || (group[d.rid] = [])).push(d);
		});
		for (var gid in group) {
			var c = [0, 0, 0];
			group[gid].forEach(function (d) { for (k = 0; k < 3; k++) c[k] += d.p[k] / group[gid].length; });
			centres[gid] = c;
		}
		brain.forEach(function (b) { if (b.vert) (area[b.rid] || (area[b.rid] = [])).push(b); });
		function any(list) { return list[Math.floor(rand() * list.length)]; }
		/* fibres between a nucleus and an area of the cortex, as many as the two are strongly connected */
		function cortex(id, label, side, slot, level, un, back, nth) {
			var target = label + side * RID_R, key = id + '>' + target + '#' + (nth || 1), st = strands[key];
			if (!area[target]) return;
			if (!st) {
				var nucleus = id % RID_R, w = ((nucleus === CAU ? CAU_W : nucleus === PUT ? PUT_W : nucleus === STN ? STN_W : THAL_W)[label] || [0, 0])[side];
				st = strands[key] = [];
				for (var i = w ? Math.max(2, Math.round(w - 4.5)) : 0; i > 0; i--) st.push({ a: any(group[id]), b: any(area[target]), bend: 0.09, r: [] });
			}
			st.forEach(function (s) { s.r[slot] = back ? { level: level, a: un, b: un + back } : { level: Math.min(level, Math.floor(s.b.resp[slot])), a: un, b: s.b.resp[slot] % 1 }; });
		}
		/* fibres from one nucleus to the next, as many as the two structures are strongly connected; open rings if inhibitory */
		function chain(from, to, slot, ua, ub, sign, nth) {
			var key = from + '>' + to + '#' + nth, st = strands[key];
			if (!st) {
				var a = from % RID_R, side = from < RID_R ? 0 : 1, w = GP_W[a] ? GP_W[a][side] : a === GPI ? GP_W[0][side] : 0;
				st = strands[key] = [];
				for (var i = w ? Math.max(2, Math.round(w - 4.5)) : 4; i > 0; i--) st.push({ a: any(group[from]), b: any(group[to]), bend: 0, r: [] });
			}
			st.forEach(function (s) { s.r[slot] = { level: 3, a: ua, b: ub, open: sign ? 0 : 1 }; });
		}
		/* a nucleus fires: all of its points, or one half of them */
		function fires(id, slot, value, half) {
			var f = fire[id] || (fire[id] = [none(), none()]);
			if (half !== 1) f[0][slot] = value;
			if (half !== 0) f[1][slot] = value;
		}
		function lit(map, t, side) { return map[t] ? Math.round(map[t][1 + side] * 3) : 0; }
		RELAYS.forEach(function (list, m) {
			list.forEach(function (rl) {
				for (var side = 0; side < 2; side++) {
					var id = rl[0] + side * RID_R, level = 0, map = ROUTES[m].map;
					rl[2].forEach(function (t) { level = Math.max(level, lit(map, t, side)); });
					if (level < 1 || !group[id]) continue;
					var un = rl[1] < 0 ? 0.02 : RELAY + (1 - RELAY) * 0.84 * rl[1];
					fires(id, m, level + un);
					rl[2].concat(rl[3] || []).forEach(function (t) { if (lit(map, t, side) >= 1) cortex(id, t, side, m, level, un); });
				}
			});
		});
		LOOPS.forEach(function (loop, o) {
			var slot = INPUTS + o, map = OUTPUTS[o].map, ev = loop.events;
			[0, 1].forEach(function (side) {
				var seen = {};
				function nth(key) { return seen[key] = (seen[key] || 0) + 1; }
				for (var name in ev) if (group[ev[name][0] + side * RID_R]) fires(ev[name][0] + side * RID_R, slot, 3 + (ev[name][2] ? 0 : 4) + ev[name][1], ev[name][3]);
				loop.cortex.forEach(function (c) {
					var e = ev[c[0]], id = e[0] + side * RID_R;
					if (group[id]) c[1].forEach(function (t) { if (c[2] || lit(map, t, side) >= 1) cortex(id, t, side, slot, 3, e[1], c[2], nth(id + '>' + t)); });
				});
				loop.chains.forEach(function (c) {
					var a = ev[c[0]], b = ev[c[1]], from = a[0] + side * RID_R, to = b[0] + side * RID_R;
					if (group[from] && group[to]) chain(from, to, slot, a[1], b[1], c[2], nth(from + '>' + to));
				});
			});
		});
		/* the corticospinal tract: from the primary motor cortex down through the internal capsule, out of the cerebrum */
		[0, 1].forEach(function (side) {
			var sx = side ? -1 : 1, st = strands['tract' + side] = [], slot = INPUTS;
			function at(x, y, z) { return [sx * x / 95 - shift[0], (z - 15) / 95 + 0.10 - shift[1], (y + 17) / 95 - shift[2]]; }
			[[23, 6], [16, 2]].forEach(function (src) {
				var from = area[src[0] + side * RID_R];
				for (var i = 0; from && i < src[1]; i++) {
					var b = any(from), s = { a: { p: at(9 + 3 * rand(), -25, -36) }, b: b, via: at(23, -17, 4), r: [] };
					if (b.resp[slot] < 0) continue;
					s.r[slot] = { level: Math.floor(b.resp[slot]), a: 0.99, b: b.resp[slot] % 1 };
					st.push(s);
				}
			});
		});
		deep.forEach(function (d) {
			var f = fire[d.rid] && fire[d.rid][d.half], named = d.label !== REST;
			brain.push({ p: d.p, n: d.n, shade: named ? 0.95 : 0.5, label: d.label, edge: 0, dim: 0, deep: 1, core: named ? 1 : 0, rid: d.rid, dome: named ? 0.35 : 0,
				resp: f ? f.map(function (v) { return v < 0 ? -1 : v + 0.03 * rand(); }) : none() });
		});
		for (var key in strands) strands[key].forEach(function (s) {
			/* out through the internal capsule: a fibre to the cortex first runs sideways, then turns to its area */
			var A = s.a.p, B = s.b.p, C = s.via || [(A[0] + B[0]) / 2 + (A[0] > 0 ? s.bend : -s.bend), (A[1] + B[1]) / 2 + (rand() - 0.5) * s.bend, (A[2] + B[2]) / 2 + (rand() - 0.5) * s.bend];
			var n = Math.max(5, Math.round((dist(A, B) + dist(A, C) + dist(C, B)) / 2 / STEP));
			for (var j = 0; j < n; j++) {
				var t = 0.02 + 0.95 * (j + 0.2 + rand() * 0.6) / n, q = 1 - t, p = [], r = none();
				for (k = 0; k < 3; k++) p[k] = q * q * A[k] + 2 * q * t * C[k] + t * t * B[k];
				for (var m = 0; m < SLOTS; m++) if (s.r[m]) r[m] = s.r[m].level + (s.r[m].open ? 4 : 0) + Math.min(0.99, s.r[m].a + (s.r[m].b - s.r[m].a) * t);
				brain.push({ p: p, n: [0, 0, 0], shade: 0.2, label: 0, edge: 0, dim: 0, deep: 1, rid: -1, dome: 0, resp: r });
			}
		});
	})();

	var N = brain.length;

	/* ---------- network ---------- */
	/* four encoders (vision, speech, touch, language) feed a shared block, which ends in two heads (action, decision).
	   A point is a unit, a line a connection. The shared block is recurrent, and is drawn folded: its input, a wider
	   hidden layer and its output, run TURNS times. Every recurrent connection carries the signal from one pass to
	   the next:
	   - the output of the block returns to its input, unit to unit (the arcs outside it), as when one block is
	     iterated with shared weights; its input and its output therefore have the same number of units;
	   - a unit feeds its own state back to itself (the small loop on it), the diagonal of the recurrence, which is
	     all there is of it in a diagonal state-space model;
	   - and it feeds other units of its layer (the arcs across the ring of the layer), the rest of the recurrent
	     weights of an RNN.
	   Within a pass the block has a residual connection: its input goes to its output unchanged as well, unit to
	   unit (the dashed arcs around the hidden layer), and is added there (the plus sign), which again needs the
	   same number of units. Only the last pass goes on to the heads. */

	var HOPS = 5, SPAN = 1.12, TAU = 6.283185;
	/* order (0..1 and a little beyond) at which the signal is at a depth: the encoders, one pass through the shared
	   layers, and after TURNS passes with the way back between them, the heads */
	var PASS = 0.18, BACK = 0.10, TURNS = 3, FIRST = 2, LAST = 4;
	function when(d) { return d <= FIRST ? 0.11 * d : d <= LAST ? 0.11 * FIRST + PASS * (d - FIRST) / (LAST - FIRST) : 0.11 * FIRST + PASS + (TURNS - 1) * (PASS + BACK) + 0.14 * (d - LAST); }
	var nodes = [], layers = [[], [], [], [], [], []];
	function zOf(l) { return SPAN - 2 * SPAN * l / HOPS; }
	function addNode(x, y, l, m) {
		layers[l].push(nodes.length);
		nodes.push({ p: [x, y, zOf(l)], l: l, m: m, w: [0, 1, 2, 3].map(function (i) { return i === m ? 1 : 0; }), inc: 0, out: 0, g: rand() });
	}
	/* encoders are stacked in the order of the buttons: vision on top, then speech, touch, language */
	var SLOT = [0, 1, 3, 2];
	[[3, 0.33, 0.078], [4, 0.32, 0.10]].forEach(function (e, l) {
		for (var m = 0; m < INPUTS; m++) {
			var cx = (SLOT[m] % 2 ? -0.10 : 0.08), cy = e[1] * (1.5 - SLOT[m]);
			for (var k = 0; k < e[0]; k++) {
				var th = TAU * k / e[0] + l * 0.5 + m * 1.1;
				addNode(cx + e[2] * Math.cos(th), cy + e[2] * Math.sin(th), l, m);
			}
		}
	});
	/* the input and the output of the block: the same number of units, in the same places around the axis */
	[[8, 0.46], [12, 0.52], [8, 0.40]].forEach(function (g, k) {
		for (var a = 0; a < g[0]; a++) {
			var th = TAU * a / g[0] + (k === 1 ? 0.37 : 0) + 0.26;
			addNode(g[1] * Math.cos(th), g[1] * Math.sin(th), k + 2, -1);
		}
	});
	for (var oh = 0; oh < 2; oh++) {
		for (var ok = 0; ok < 3; ok++) {
			var ot = TAU * ok / 3 + 0.5 + oh;
			addNode(0.085 * Math.cos(ot), (oh ? -0.22 : 0.22) + 0.085 * Math.sin(ot), HOPS, -1);
			nodes[nodes.length - 1].out = oh + 1;
		}
	}

	var edges = [], seen = {};
	function link(a, b) {
		var key = a + '-' + b;
		if (b === undefined || seen[key]) return;
		seen[key] = 1;
		edges.push({ a: a, b: b, l: nodes[a].l, j: (rand() - 0.5) * 0.06, g: rand() });
	}
	function d2(a, b) {
		var x = nodes[a].p[0] - nodes[b].p[0], y = nodes[a].p[1] - nodes[b].p[1];
		return x * x + y * y;
	}
	function wire(l) {
		layers[l].forEach(function (a) {
			var to = layers[l + 1].filter(function (b) { return l > 0 || nodes[b].m === nodes[a].m; });
			to.sort(function (u, v) { return d2(a, u) - d2(a, v); });
			link(a, to[0]); link(a, to[1]);
			if (l !== 1) link(a, to[2 + Math.floor(rand() * Math.min(2, to.length - 2))]);
		});
		layers[l + 1].forEach(function (b) {
			var from = layers[l].filter(function (a) { return l > 0 || nodes[a].m === nodes[b].m; });
			from.sort(function (u, v) { return d2(u, b) - d2(v, b); });
			link(from[0], b);
		});
	}
	for (var l = 0; l < HOPS; l++) wire(l);

	var NODE_R_ = 0.050;
	/* how strongly each shared unit follows each modality: averaged over its inputs */
	function mixLayer(ll) {
		edges.forEach(function (e) {
			if (nodes[e.b].l !== ll) return;
			var a = nodes[e.a], b = nodes[e.b];
			for (var m = 0; m < INPUTS; m++) b.w[m] += a.w[m];
			b.inc++;
		});
		layers[ll].forEach(function (id) {
			var nd = nodes[id];
			for (var m = 0; m < INPUTS; m++) nd.w[m] /= nd.inc || 1;
		});
	}
	for (var ll = 2; ll <= HOPS; ll++) mixLayer(ll);
	nodes.forEach(function (nd) {
		nd.s = nd.out ? [0, 0, 0, 0] : nd.m < 0 ? nd.w.map(function (v) { return smooth(0.10, 0.55, v); }) : nd.w.slice();
	});

	/* curves drawn point by point. rec 1: answers once per pass; 2: carries the signal from one pass to the next;
	   3: the same, for the state of a unit, which also outlasts the last pass */
	var curves = [], LOOP_R = 0.048, TURN_U = PASS + BACK;
	function least(sa, sb) { return sa.map(function (v, i) { return Math.min(v, sb[i]); }); }
	function bezier(A, C, B, t0, t1) {
		return function (t) { t = t0 + (t1 - t0) * t; var q = 1 - t; return [0, 1, 2].map(function (k) { return q * q * A[k] + 2 * q * t * C[k] + t * t * B[k]; }); };
	}
	function lengthOf(at) { var len = 0; for (var i = 0; i < 16; i++) len += dist(at(i / 16), at((i + 1) / 16)); return len; }
	/* a point between two units, pushed out from the axis to a given distance from it */
	function outside(A, B, r) {
		var x = (A[0] + B[0]) / 2, y = (A[1] + B[1]) / 2, l = Math.sqrt(x * x + y * y) || 1;
		return [x * r / l, y * r / l, (A[2] + B[2]) / 2];
	}
	/* the state of a unit: once around its loop from one pass to the next */
	layers[FIRST].concat(layers[FIRST + 1], layers[LAST]).forEach(function (id) {
		var nd = nodes[id], up = nd.p[1] < 0 ? -1 : 1, cy = nd.p[1] + up * (NODE_R_ * 0.5 + LOOP_R);
		curves.push({ len: TAU * LOOP_R, rec: 3, g: nd.g, s: nd.s,
			at: function (t) { return [nd.p[0], cy - up * LOOP_R * Math.cos(TAU * t), nd.p[2] + LOOP_R * Math.sin(TAU * t)]; },
			u: function (t) { return when(nd.l) + TURN_U * t; } });
	});
	/* the other recurrent weights of a layer: from a unit to another unit that answers to the same input */
	[FIRST, FIRST + 1, LAST].forEach(function (l) {
		var ring = layers[l], done = {};
		for (var m = 0; m < INPUTS; m++) {
			var act = ring.filter(function (id) { return nodes[id].s[m] > 0.25; });
			act.forEach(function (a) {
				for (var c = 0; c < 2 && act.length > 1; c++) {
					var b = act[Math.floor(rand() * act.length)], key = Math.min(a, b) + '-' + Math.max(a, b);
					if (b === a || done[key]) continue;
					done[key] = 1;
					var A = nodes[a].p, B = nodes[b].p, at = bezier(A, [(A[0] + B[0]) * 0.27, (A[1] + B[1]) * 0.27, A[2]], B, 0.11, 0.89);
					curves.push({ len: lengthOf(at) * 0.45, rec: 2, g: rand(), s: least(nodes[a].s, nodes[b].s), at: at,
						u: function (t) { return when(l) + TURN_U * t; } });
				}
			});
		}
	});
	/* unit to unit, from the output of the block: back to its input, and the residual connection that arrives there */
	layers[LAST].forEach(function (id, i) {
		var out = nodes[id], inp = nodes[layers[FIRST][i]], A = inp.p, B = out.p, s = least(inp.s, out.s);
		var home = bezier(B, outside(A, B, 0.90), A, 0.07, 0.93);
		curves.push({ len: lengthOf(home) * 0.7, rec: 2, g: rand(), s: s, at: home, u: function (t) { return when(LAST) + BACK * t; } });
		var C = outside(A, B, 0.72), skip = bezier(A, C, B, 0.09, 0.80), len = lengthOf(skip);
		curves.push({ len: len * 0.6, rec: 1, dash: Math.round(len / 0.085), g: rand(), s: s, at: skip, u: function (t) { return when(FIRST) + PASS * 0.9 * t; } });
		/* the plus sign where it is added: a circle and a cross, facing the reader */
		var G = bezier(A, C, B, 0.87, 0.87)(0), R = 0.024, sum = function () { return when(LAST) - 0.01; };
		curves.push({ len: TAU * R, rec: 1, g: rand(), s: s, u: sum, at: function (t) { return [G[0], G[1] + R * Math.cos(TAU * t), G[2] + R * Math.sin(TAU * t)]; } });
		curves.push({ len: 1.4 * R, rec: 1, g: rand(), s: s, u: sum, at: function (t) { return [G[0], G[1] + 1.4 * R * (t - 0.5), G[2]]; } });
		curves.push({ len: 1.4 * R, rec: 1, g: rand(), s: s, u: sum, at: function (t) { return [G[0], G[1], G[2] + 1.4 * R * (t - 0.5)]; } });
	});

	var net = []; /* {a, b, t, u, kind, g, s, o, rec} */
	var PER_NODE = 170, NODE_R = NODE_R_;
	nodes.forEach(function (nd) {
		for (var k = 0; k < PER_NODE; k++) {
			var d = randDir(), r = k === 0 ? 0 : NODE_R * (k % 3 === 0 ? Math.cbrt(rand()) * 0.85 : 1);
			var p = [nd.p[0] + d[0] * r, nd.p[1] + d[1] * r, nd.p[2] + d[2] * r];
			net.push({ a: p, b: p, t: k === 0 ? 1 : 0, u: when(nd.l), kind: 0, g: nd.g, s: nd.s, o: nd.out, rec: nd.l >= FIRST && nd.l <= LAST ? 1 : 0 });
		}
	});
	var left = N - net.length, total = 0, paths = edges.concat(curves);
	edges.forEach(function (e) { e.len = dist(nodes[e.a].p, nodes[e.b].p); });
	paths.forEach(function (e) { total += e.len; });
	var used = 0;
	paths.forEach(function (e, idx) {
		var n = idx === paths.length - 1 ? left - used : Math.round(left * e.len / total);
		n = Math.max(0, Math.min(n, left - used));
		used += n;
		var k, t;
		if (e.at) {
			for (k = 0; k < n; k++) {
				t = (k + rand() * 0.6) / n;
				if (e.dash) t = (Math.floor(t * e.dash) + 0.58 * (t * e.dash % 1)) / e.dash;
				var p = e.at(t); net.push({ a: p, b: p, t: t, u: e.u(t), kind: 1, g: e.g, s: e.s, o: 0, rec: e.rec });
			}
			return;
		}
		var sa = nodes[e.a].s, sb = nodes[e.b].s;
		var s = sa.map(function (v, i) { return Math.min(v, sb[i]); });
		for (k = 0; k < n; k++) {
			t = 0.075 + 0.85 * (k + rand() * 0.6) / n;
			net.push({ a: nodes[e.a].p, b: nodes[e.b].p, t: t, u: when(e.l + t) + e.j, kind: 1, g: e.g, s: s, o: nodes[e.b].out, rec: e.l >= FIRST && e.l < LAST ? 1 : 0 });
		}
	});
	while (net.length < N) net.push(net[Math.floor(rand() * net.length)]);

	/* ---------- pair brain points with network points, front to back ---------- */

	function order(arr, zf) {
		var idx = [], key = [];
		for (var i = 0; i < arr.length; i++) { idx.push(i); key.push(zf(arr[i]) + (rand() - 0.5) * 0.25); }
		idx.sort(function (a, b) { return key[b] - key[a]; });
		return idx;
	}
	var bo = order(brain, function (o) { return o.p[2]; });
	var no = order(net, function (o) { return o.a[2] + (o.b[2] - o.a[2]) * o.t; });

	var STRIDE = 32, data = new Float32Array(N * STRIDE);
	for (var r = 0; r < N; r++) {
		var B = brain[bo[r]], T = net[no[r]], q = r * STRIDE;
		/* WebGL1 promises only eight attributes, so the response to an action called off rides with a_brain, the decision
		   response with a_nrm, the output head and the kind of recurrence with a_na, the swell with a_nb and the action response with a_q */
		data[q] = B.p[0]; data[q + 1] = B.p[1]; data[q + 2] = B.p[2]; data[q + 3] = B.resp[6];
		data[q + 4] = B.n[0]; data[q + 5] = B.n[1]; data[q + 6] = B.n[2]; data[q + 7] = B.resp[5];
		data[q + 8] = T.a[0]; data[q + 9] = T.a[1]; data[q + 10] = T.a[2]; data[q + 11] = T.o + 4 * T.rec;
		data[q + 12] = T.b[0]; data[q + 13] = T.b[1]; data[q + 14] = T.b[2]; data[q + 15] = B.dome;
		data[q + 16] = T.t;
		data[q + 17] = Math.min(0.999, B.shade) + 2 * B.edge;
		data[q + 18] = rand() * 0.999 + 2 * B.dim + 4 * (B.wire || 0) + 8 * (B.deep || 0);
		data[q + 19] = T.kind + 2 * B.label;
		data[q + 20] = Math.min(1, Math.max(0, 0.84 * r / N + 0.16 * rand()));
		data[q + 21] = T.u;
		data[q + 22] = T.g;
		data[q + 23] = B.resp[4];
		for (var m = 0; m < 4; m++) { data[q + 24 + m] = B.resp[m]; data[q + 28 + m] = T.s[m]; }
	}

	/* ---------- shaders ---------- */

	var VS = [
		'attribute vec4 a_brain, a_nrm, a_na, a_nb, a_p, a_q, a_rb, a_wn;',
		'uniform mat3 u_rot;',
		'uniform float u_morph, u_time, u_wave, u_aspect, u_px, u_zoom, u_mouseOn, u_pass, u_still;',
		'uniform vec2 u_hover, u_lift;',
		'uniform vec3 u_hc0, u_hc1;',
		'uniform vec2 u_center, u_mouse;',
		'uniform vec4 u_mod;',
		'uniform vec3 u_sig;',
		'uniform vec3 u_out;',
		'varying vec4 v_col;',
		'varying float v_occ, v_ring;',
		'const float TURN = ' + (PASS + BACK).toFixed(2) + ';',
		'const float OUT0 = ' + OUT0.toFixed(2) + ', OUTK = ' + OUTK.toFixed(2) + ';',
		'const vec3 NAVY = vec3(0.07, 0.12, 0.26);',
		'const vec3 MIST = vec3(0.38, 0.46, 0.63);',
		'const vec3 BLUE = vec3(0.12, 0.36, 0.77);',
		'const vec3 ACT = vec3(0.85, 0.16, 0.30);',
		'const vec3 DEC = vec3(0.10, 0.45, 0.94);',
		'const float LIFT = 0.05, WIDEN = 0.08, GROW = 0.40;',
		'float g_fade;',
		'float wave(float u) {',
		'  float ph = fract(u_wave - u * 0.5);',
		'  return mix(exp(-g_fade * ph) * (1.0 - exp(-70.0 * ph)), 0.8, u_still);',
		'}',
		'float resp(float v) {',
		'  return step(0.0, v) * floor(v) / 3.0 * wave(fract(v));',
		'}',
		'void main() {',
		'  float t0 = a_p.x;',
		'  float edge = floor(a_p.y * 0.5), shade = a_p.y - 2.0 * edge;',
		'  float deep = floor(a_p.z * 0.125), pz = a_p.z - 8.0 * deep;',
		'  float wire = floor(pz * 0.25), dim = floor((pz - 4.0 * wire) * 0.5), rnd = pz - 4.0 * wire - 2.0 * dim;',
		'  float unit = wire * step(0.9, shade), nuc = deep * step(0.9, shade);',
		'  /* along a fibre of the thalamus the signal passes as a short pulse; elsewhere it lingers */',
		'  float fibre = deep * step(shade, 0.4);',
		'  g_fade = mix(4.0, 10.0, fibre);',
		'  float label = floor(a_p.w * 0.5), kind = a_p.w - 2.0 * label;',
		'  float node = 1.0 - kind;',
		'  float core = node * t0;',
		'  float k = clamp((u_morph - a_q.x * 0.6) / 0.4, 0.0, 1.0);',
		'  float e = k * k * (3.0 - 2.0 * k);',
		'  float fly = sin(3.14159 * e);',
		'  vec3 b = a_brain.xyz + a_nrm.xyz * 0.004 * sin(u_time * 1.3 + rnd * 6.2832);',
		'  /* the region under the pointer swells: its middle rises along the surface normal and spreads a little, its border stays where it is */',
		'  float rid = label + 64.0 * step(a_brain.x, 0.0);',
		'  vec2 hv = (1.0 - step(0.5, abs(rid - u_hover))) * (1.0 - dim) * u_lift;',
		'  float hov = hv.x + hv.y;',
		'  b += a_nb.w * (a_nrm.xyz * LIFT * hov + (a_brain.xyz - u_hc0) * (WIDEN * hv.x) + (a_brain.xyz - u_hc1) * (WIDEN * hv.y));',
		'  vec3 n = mix(a_na.xyz, a_nb.xyz, t0);',
		'  vec3 swirl = vec3(sin(rnd * 91.7), cos(rnd * 57.3), sin(rnd * 33.1 + 1.7)) * 0.17;',
		'  vec3 pos = u_rot * (mix(b, n, e) + swirl * fly);',
		'  float w = 5.4 - pos.z;',
		'  vec2 ndc = pos.xy * 3.4 * u_zoom / w;',
		'  ndc.x /= u_aspect;',
		'  ndc += u_center;',
		'  vec2 dm = (ndc - u_mouse) * vec2(u_aspect, 1.0);',
		'  float push = u_mouseOn * e * exp(-dot(dm, dm) / 0.010);',
		'  ndc += normalize(dm + 1e-5) / vec2(u_aspect, 1.0) * push * 0.045;',
		'  vec3 nr = u_rot * a_nrm.xyz;',
				'  float vis = mix(mix(mix(0.30, 1.0, smoothstep(-0.35, 0.25, nr.z)) * mix(1.0, 0.55, dim), mix(1.0, smoothstep(-0.15, 0.2, nr.z), unit), wire), 1.0, max(e, deep));',
		'  float lit = clamp(dot(nr, vec3(-0.37, 0.74, 0.56)), 0.0, 1.0);',
		'  float fog = mix(0.50, 1.0, smoothstep(-1.2, 1.2, pos.z));',
		'  float act = clamp(u_mod.x * resp(a_rb.x) + u_mod.y * resp(a_rb.y) + u_mod.z * resp(a_rb.z) + u_mod.w * resp(a_rb.w), 0.0, 1.0);',
		'  vec3 tint = 0.5 + 0.5 * cos(label * 2.4 + vec3(0.0, 2.1, 4.2));',
		'  vec3 cb = mix(mix(mix(MIST, tint, 0.30), NAVY, max(shade, 0.6 * edge)), mix(mix(MIST, NAVY, 0.6), NAVY, unit), wire);',
		'  cb = mix(cb, mix(MIST, NAVY, 0.35), deep);',
		'  float lit2 = smoothstep(0.0, 0.45, act);',
		'  /* the output answers in the second half of each wave, whatever the input: a point may serve both outputs, at different moments */',
		'  /* its stages follow one another closely, so each fades sooner than a stage of the input does */',
		'  /* deep inside, where many stages follow one another within a few millimetres, sooner still */',
		'  /* a level of 4 or more marks an inhibitory fibre or a nucleus that is held down */',
		'  float la = floor(a_q.w), ld = floor(a_nrm.w), lh = floor(a_brain.w);',
		'  float ha = step(4.0, la), hd = step(4.0, ld), hh = step(4.0, lh);',
		'  /* an active nucleus stays lit a little longer than the rings around it, so the result of each step can be read */',
		'  g_fade = mix(7.0, mix(mix(13.0, 30.0, ha), 30.0, fibre), deep);',
		'  float oa = u_out.x * step(0.0, a_q.w) * (la - 4.0 * ha) / 3.0 * wave(OUT0 + OUTK * fract(a_q.w));',
		'  g_fade = mix(7.0, mix(mix(13.0, 30.0, hd), 30.0, fibre), deep);',
		'  float od = u_out.y * step(0.0, a_nrm.w) * (ld - 4.0 * hd) / 3.0 * wave(OUT0 + OUTK * fract(a_nrm.w));',
		'  g_fade = mix(7.0, mix(mix(13.0, 30.0, hh), 30.0, fibre), deep);',
		'  float oh = u_out.z * step(0.0, a_brain.w) * (lh - 4.0 * hh) / 3.0 * wave(OUT0 + OUTK * fract(a_brain.w));',
		'  g_fade = 4.0;',
		'  float isDec = step(max(oa, oh), od);',
		'  float lit3 = smoothstep(0.0, 0.45, max(max(oa, oh), od));',
		'  /* those are drawn as open rings, larger and fewer than the dots, so that the ring can be seen */',
		'  float open = mix(mix(ha, hh, step(oa, oh)), hd, isDec) * deep;',
		'  float ring = open * lit3;',
		'  /* a lit link is drawn in a deeper shade of the signal, so it stands out from the lit cortex around it */',
		'  cb = mix(mix(cb, u_sig, lit2), mix(ACT, DEC, isDec), lit3) * mix(1.0, mix(1.0, 0.62, max(lit2, lit3)), max(wire, fibre * 0.6));',
		'  lit2 = max(lit2, lit3);',
		'  float ab = mix(mix(mix(mix(0.72, 0.98, max(shade, 0.5 * edge)) * mix(1.0, 0.78, lit), mix(0.62 + 0.6 * shade, 0.95, unit), wire), 0.14 * shade * step(0.4, shade), deep), mix(1.0, 0.85, deep), lit2);',
		'  ab = mix(ab, 1.0, ring) * (1.0 - open * fibre * step(rnd, 0.5));',
		'  float sd = mix(mix(1.6, 2.4, nuc) * (1.0 + 0.3 * lit2 + 0.9 * lit3 * nuc), mix(5.2, 5.6, nuc), ring);',
		'  float sb = mix(mix(mix(1.9, 2.5, shade), mix(1.7, 5.6, unit), wire) * (1.0 + 0.7 * lit2), sd, deep) * (1.0 + GROW * hov * mix(0.6, 1.0, a_nb.w));',
		'  /* recurrence (see the network): the shared block answers once per pass; a recurrent connection carries the */',
		'  /* signal as a short pulse from each pass to the next, and the state of a unit outlasts the last pass */',
		'  float rec = floor(a_na.w * 0.25), oc = a_na.w - 4.0 * rec;',
		'  float again = step(0.5, rec), state = step(2.5, rec), back = again * (1.0 - state) * step(1.5, rec);',
		'  g_fade = mix(4.0, mix(9.0, 16.0, step(1.5, rec)), again);',
		'  float gw = max(wave(a_q.y), again * max(wave(a_q.y + TURN), (1.0 - back) * wave(a_q.y + 2.0 * TURN)));',
		'  g_fade = 4.0;',
		'  float gn = gw * mix(0.65, 1.0, a_q.z);',
		'  float pulse = smoothstep(0.0, 0.45, dot(a_wn, u_mod) * gn);',
		'  float head = step(1.5, oc);',
		'  float pout = smoothstep(0.0, 0.45, step(0.5, oc) * mix(u_out.x + u_out.z, u_out.y, head) * gn);',
		'  vec3 cn = mix(mix(mix(mix(MIST, BLUE, 0.30), NAVY, node), u_sig, pulse), mix(ACT, DEC, head), pout);',
		'  pulse = max(pulse, pout);',
		'  float an = mix(mix(0.26, 0.90, node), mix(0.60, 1.0, node), pulse);',
		'  float sn = mix(1.3, 2.0, node) * (1.0 + 1.0 * pulse * kind) + core * (6.5 + 2.5 * pulse);',
		'  float alpha = mix(ab * vis, an, e) * fog * (1.0 - 0.35 * fly);',
		'  v_col = vec4(mix(cb, cn, e), alpha);',
		'  float depth = clamp((2.0 - pos.z) / 4.0, 0.0, 1.0) * 2.0 - 1.0;',
		'  v_occ = u_pass;',
		'  v_ring = ring;',
		'  if (u_pass > 0.5) {',
		'    /* occluder pass: the part of the brain that has not left yet hides what is behind it */',
		'    /* a link also hides the cortex right under it, which leaves it a thin clear margin */',
		'    gl_PointSize = mix(10.5, sb + 2.4, wire) * u_px * u_zoom * 5.4 / w;',
		'    gl_Position = (e > 0.0005 || deep > 0.5) ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(ndc, depth + mix(0.07, 0.003, wire), 1.0);',
		'  } else {',
		'    gl_PointSize = max(1.0, mix(sb, sn, e) * u_px * u_zoom * 5.4 / w);',
		'    /* the thalamus is seen through the cortex for as long as it is part of the brain */',
		'    gl_Position = vec4(ndc, mix(depth, -0.99, deep * (1.0 - step(0.0005, e))), 1.0);',
		'  }',
		'}'
	].join('\n');

	var FS = [
		'precision mediump float;',
		'varying vec4 v_col;',
		'varying float v_occ, v_ring;',
		'uniform float u_dark;',
		'void main() {',
		'  float r = length(gl_PointCoord - 0.5) * 2.0;',
		'  if (v_occ > 0.5 && r > 1.0) discard;',
		'  float a = smoothstep(1.0, mix(0.5, 0.78, v_ring), r) * mix(1.0, smoothstep(0.34, 0.56, r), v_ring) * v_col.a;',
		'  /* on the dark page the ink turns into light: a dark colour is mirrored in lightness, its hue kept, and a */',
		'  /* light one stays as it is */',
		'  vec3 c = v_col.rgb;',
		'  vec3 l = c + max(0.0, 1.0 - max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b));',
		'  gl_FragColor = vec4(mix(mix(vec3(1.0), c, a), l * a, u_dark), 1.0);',
		'}'
	].join('\n');

	function compile(type, src) {
		var s = gl.createShader(type);
		gl.shaderSource(s, src); gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
		return s;
	}
	var prog = gl.createProgram();
	gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
	gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
	gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
	gl.useProgram(prog);

	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
	[['a_brain', 4, 0], ['a_nrm', 4, 4], ['a_na', 4, 8], ['a_nb', 4, 12], ['a_p', 4, 16], ['a_q', 4, 20], ['a_rb', 4, 24], ['a_wn', 4, 28]].forEach(function (a) {
		var loc = gl.getAttribLocation(prog, a[0]);
		if (loc < 0) return;
		gl.enableVertexAttribArray(loc);
		gl.vertexAttribPointer(loc, a[1], gl.FLOAT, false, STRIDE * 4, a[2] * 4);
	});
	var U = {};
	['u_rot', 'u_morph', 'u_time', 'u_wave', 'u_aspect', 'u_px', 'u_zoom', 'u_mouseOn', 'u_hover', 'u_lift', 'u_hc0', 'u_hc1', 'u_pass', 'u_center', 'u_mouse', 'u_mod', 'u_sig', 'u_out', 'u_still', 'u_dark'].forEach(function (n) {
		U[n] = gl.getUniformLocation(prog, n);
	});
	gl.enable(gl.DEPTH_TEST);
	/* ink on the white page is multiplied in; light on the dark page is screened in: both are order independent */
	var dark = null;
	function theme() {
		var d = root.getAttribute('data-theme') === 'dark';
		if (d === dark) return;
		dark = d;
		if (d) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.clearColor(14 / 255, 17 / 255, 22 / 255, 1); }
		else { gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.clearColor(1, 1, 1, 1); }
	}
	theme();

	/* ---------- state ---------- */

	var params = {};
	location.search.replace(/[?&]([a-z]+)=([^&]*)/g, function (_, k, v) { params[k] = parseFloat(v); });
	if (!('debug' in params)) params = {}; /* ?debug=1&m=&t=&mod=&out= freezes the scene for screenshots */
	var frozen = 'm' in params || 't' in params;
	var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	var W = 1, H = 1, dpr = 1, zoom = 1, zoomBrain = 1, zoomNet = 1, center = [0.3, 0], dropNet = 0;
	function resize() {
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		W = canvas.clientWidth; H = canvas.clientHeight;
		wide = !!(W && window.getComputedStyle && getComputedStyle(document.body).getPropertyValue('--u').replace(/\s/g, ''));
		canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
		gl.viewport(0, 0, canvas.width, canvas.height);
		layout();
	}
	/* fit the scene into the room the text leaves: beside it on wide screens, above it on narrow ones */
	var narrowMQ = window.matchMedia ? window.matchMedia('(max-aspect-ratio: 115/100)') : null;
	/* a phone that lays the page out much wider than it is (see home.css, which sets --u for it): lengths are
	   then counted in units of 1/390 of the width, as the stylesheet does, instead of in px */
	var wide = false;
	function unit() { return wide ? W / 390 : 1; }
	var heroBox = document.querySelector('.hero-in'), heroTitle = document.querySelector('.hero h1'), heroEl = document.querySelector('.hero');
	/* where an element of the text column rests, ignoring the transforms that animate it */
	function rest(el) {
		var o = heroEl.getBoundingClientRect(), x = 0, y = 0;
		for (var n = el; n && n !== heroEl; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
		return { top: o.top + y, bottom: o.top + y + el.offsetHeight, right: o.left + x + el.offsetWidth };
	}
	var modsBox = document.querySelector('.mods'), dialBox = document.querySelector('.dial'), navBox = document.querySelector('.nav');
	var shortMQ = window.matchMedia ? window.matchMedia('(max-height: 520px)') : null;
	/* half heights of the two shapes at zoom 1, in units of H, and the gap between the scene and its controls */
	var BRAIN_H = 0.232, NET_H = 0.228, GAP = 22;
	function layout() {
		if (!W || !H) return;
		var narrow = narrowMQ ? narrowMQ.matches : W / H <= 1.15;
		var top = (navBox ? navBox.getBoundingClientRect().bottom : 54) + 8 * unit();
		var x0, x1, y0 = top, y1, cap;
		root.style.removeProperty('--ctl');
		if (modsBox) modsBox.classList.remove('stack'); /* measured as one row first */
		if (narrow) {
			if (modsBox) modsBox.classList.add('stack');
			x0 = 8 * unit(); x1 = W - 8 * unit(); cap = 0.95;
			y1 = (heroTitle ? rest(heroTitle).top : H * 0.55) - 10 * unit();
			root.style.removeProperty('--cx');
		} else {
			var right = 0;
			if (heroBox) Array.prototype.forEach.call(heroBox.children, function (c) { right = Math.max(right, rest(c).right); });
			x0 = (right || W * 0.45) + 24;
			var col = heroBox ? rest(heroBox).right : (W + 980) / 2;
			x1 = Math.min(W - 12, col + Math.max(96, 0.12 * W));
			cap = 1.12;
			if (modsBox && modsBox.offsetWidth > W - 12 - (x0 - 8)) modsBox.classList.add('stack');
			var mw = modsBox ? modsBox.getBoundingClientRect() : null;
			y1 = (mw && mw.height ? mw.top : H * 0.86) - 8;
			var ui = (x0 + x1) / 2;
			if (mw && mw.width) ui = Math.max(mw.width / 2 + 12, Math.min(ui, W - 12 - mw.width / 2));
			root.style.setProperty('--cx', Math.round(ui) + 'px');
		}
		var hw = Math.max(40, (x1 - x0) / 2), hh = Math.max(40, (y1 - y0) / 2), cy = (y0 + y1) / 2;
		var mid = 0, ctl = 0, reach = 0;
		if (!narrow && heroBox && heroBox.children.length) {
			mid = (rest(heroBox.children[0]).top + rest(heroBox.children[heroBox.children.length - 1]).bottom) / 2;
			if (modsBox && dialBox && !(shortMQ && shortMQ.matches)) {
				/* the scene and its controls are read as one figure: that figure, not the scene alone, shares the
				   middle line of the text. It may reach as far above that line as below it. */
				ctl = dialBox.getBoundingClientRect().bottom - modsBox.getBoundingClientRect().top;
				reach = Math.min(mid - y0, H - 52 - mid);
				if (ctl <= 0 || 2 * reach - ctl - GAP < 160) ctl = 0;
			}
		}
		if (ctl) {
			hh = (2 * reach - ctl - GAP) / 2;
		} else if (mid && mid - y0 > 80 && y1 - mid > 80) {
			/* no room for that: the scene alone sits on the middle line of the text */
			cy = mid; hh = Math.min(mid - y0, y1 - mid);
		} else mid = 0;
		zoomBrain = Math.min(cap, hw / (0.31 * H), hh / (0.25 * H));
		zoomNet = Math.min(cap, hw / (0.40 * H), hh / (0.22 * H));
		zoom = zoomBrain;
		if (ctl) {
			var tall = 2 * H * Math.max(BRAIN_H * zoomBrain, NET_H * zoomNet), figure = tall + GAP + ctl;
			cy = mid - figure / 2 + tall / 2;
			root.style.setProperty('--ctl', Math.round(H - (mid + figure / 2)) + 'px');
			/* the network is the shorter shape: it comes down to rest as close above the controls as the brain does */
			dropNet = (tall - 2 * H * NET_H * zoomNet) / H;
		} else dropNet = 0;
		if (mid) cy -= 0.0075 * H * zoomBrain; /* the tilted, foreshortened cloud reads a little low; so does the text box */
		center = [(x0 + x1) / W - 1, 1 - 2 * cy / H];
		/* where the scene sits, for the pattern behind the page, which is taken back under it */
		window.sceneSpot = { x: (x0 + x1) / 2, y: cy, rx: H * Math.max(0.31 * zoomBrain, 0.40 * zoomNet), ry: H * Math.max(0.25 * zoomBrain, 0.22 * zoomNet) };
	}
	window.addEventListener('resize', resize);
	resize();
	if (window.MutationObserver) new MutationObserver(layout).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
	window.addEventListener('load', layout);

	var YAW0 = -1.32, PITCH0 = 0.14;
	var yaw = 'yaw' in params ? params.yaw : 0, pitch = 'pitch' in params ? params.pitch : 0;
	var vy = 0, vp = 0, dragging = false, lx = 0, ly = 0;
	var mouse = [9, 9], mousePx = [-999, -999], mouseOn = 0, mouseTarget = 0, moved = false;

	/* the page gives under a scroll or a vertical swipe and springs back */
	var PULL_MAX = 110, pull = 0, pullV = 0, pullHeld = false, pullBase = 0, pullT = 0, pullShown = 0, shiftY = 0;
	function rubber(x) { return (x < 0 ? -1 : 1) * PULL_MAX * (1 - 1 / (Math.abs(x) * 0.55 / PULL_MAX + 1)); }
	if (!reduce) {
		window.addEventListener('wheel', function (e) {
			if (e.ctrlKey) return; /* pinch */
			var d = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
			var room = 1 - Math.min(1, Math.abs(pull) / PULL_MAX);
			pullV -= d * 12 * room * room;
		}, { passive: true });
	}

	var dragId = -1, gesture = '', sx = 0, sy = 0;
	canvas.addEventListener('pointerdown', function (e) {
		if (e.button || dragging) return; /* primary button, one finger */
		/* a finger either turns the scene (sideways) or pulls the page (up and down); a mouse always turns it */
		gesture = e.pointerType === 'touch' && !reduce ? '' : 'rotate'; sx = e.clientX; sy = e.clientY;
		dragging = true; dragId = e.pointerId; lx = e.clientX; ly = e.clientY; vy = vp = 0;
		try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
		canvas.classList.add('grab');
	});
	function end(e) {
		if (e && e.pointerId !== dragId) return;
		if (gesture === 'pull') { pullHeld = false; pullV = Math.max(-1500, Math.min(1500, pullV)); }
		gesture = '';
		dragging = false; dragId = -1; canvas.classList.remove('grab');
	}
	canvas.addEventListener('pointerup', end);
	canvas.addEventListener('pointercancel', end);
	canvas.addEventListener('lostpointercapture', end);
	window.addEventListener('blur', function () { end(); });
	window.addEventListener('pointermove', function (e) {
		mouse = [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2];
		mousePx = [e.clientX, e.clientY];
		mouseTarget = e.pointerType === 'touch' || e.target !== canvas ? 0 : 1;
		moved = true;
		if (!dragging || e.pointerId !== dragId) return;
		if (!gesture) {
			var tx = e.clientX - sx, ty = e.clientY - sy;
			if (tx * tx + ty * ty < 64) return;
			gesture = Math.abs(ty) > 1.5 * Math.abs(tx) ? 'pull' : 'rotate';
			lx = e.clientX; ly = e.clientY;
			if (gesture === 'pull') { pullHeld = true; pullBase = e.clientY - pull; pullT = performance.now(); }
		}
		if (gesture === 'pull') {
			var tn = performance.now(), np = rubber(e.clientY - pullBase);
			pullV = (np - pull) / Math.max(0.008, (tn - pullT) / 1000);
			pullT = tn; pull = np;
			return;
		}
		var dx = e.clientX - lx, dy = e.clientY - ly;
		lx = e.clientX; ly = e.clientY;
		vy = dx * 0.006; vp = dy * 0.005;
		yaw += vy; pitch = Math.max(-1.1, Math.min(1.1, pitch + vp));
	});
	document.documentElement.addEventListener('pointerleave', function () { mouseTarget = 0; mousePx = [-999, -999]; moved = true; });

	/* morph: automatic cycle until the reader takes the slider */
	var HOLD_A = 6.6, MOVE = 3.4, HOLD_B = 6.6, CYCLE = HOLD_A + MOVE + HOLD_B + MOVE;
	var morph = 'm' in params ? params.m : 0, manualUntil = 0, clock = 0, shown = -1;
	function auto(t) {
		var c = t % CYCLE, x;
		if (c < HOLD_A) x = 0;
		else if (c < HOLD_A + MOVE) x = (c - HOLD_A) / MOVE;
		else if (c < HOLD_A + MOVE + HOLD_B) x = 1;
		else x = 1 - (c - HOLD_A - MOVE - HOLD_B) / MOVE;
		return x * x * (3 - 2 * x);
	}
	var goal = -1; /* where a click on "Brain" or "Neural network" is heading */
	if (slider) {
		slider.addEventListener('input', function () {
			morph = slider.value / 1000;
			goal = -1;
			manualUntil = performance.now() + 9000;
		});
	}
	[['.dial .a', 0], ['.dial .b', 1]].forEach(function (d) {
		var el = document.querySelector(d[0]);
		if (el) el.addEventListener('click', function () { goal = d[1]; manualUntil = performance.now() + 9000; });
	});

	/* The order the scene plays on its own is drawn afresh on every visit. Each input stays for two waves and
	   meets both outputs; inputs come in shuffled rounds of four, and no input plays twice in a row. */
	var playIn = [], playOut = [];
	function inputAt(k) {
		while (playIn.length <= k) {
			var bag = [0, 1, 2, 3];
			for (var i = 3; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
			if (playIn.length && bag[0] === playIn[playIn.length - 1]) { var w = 1 + Math.floor(Math.random() * 3); bag[0] = bag[w]; bag[w] = playIn[playIn.length - 1]; }
			playIn = playIn.concat(bag);
		}
		return playIn[k];
	}
	function outputAt(k) {
		while (playOut.length <= k) { var first = Math.random() < 0.5 ? 0 : 1; playOut.push(first, 1 - first); }
		return playOut[k];
	}

	/* modality: plays on its own until the reader picks one */
	var RATE = 0.20, picked = 'mod' in params ? params.mod : -1, current = -1, mod = [0, 0, 0, 0];
	var buttons = document.querySelectorAll('[data-mod-pick]');
	Array.prototype.forEach.call(buttons, function (b) {
		b.addEventListener('click', function () { picked = +b.getAttribute('data-mod-pick'); });
	});
	function setModality(m) {
		if (m === current) return;
		current = m;
		root.setAttribute('data-mod', m);
		Array.prototype.forEach.call(buttons, function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-mod-pick') === m ? 'true' : 'false'); });
	}
	/* output: plays on its own until the reader picks one */
	var pickedOut = 'out' in params ? params.out : -1, currentOut = -1, halted = false, outw = [0, 0, 0];
	var outButtons = document.querySelectorAll('[data-out-pick]');
	Array.prototype.forEach.call(outButtons, function (b) {
		b.addEventListener('click', function () { pickedOut = +b.getAttribute('data-out-pick'); });
	});
	/* now and then an action is called off instead of carried out; never the first one, never twice in a row */
	var halts = [];
	function haltAt(k) {
		while (halts.length <= k) halts.push(halts.length > 1 && !halts[halts.length - 1] && Math.random() < 0.3);
		return halts[k];
	}
	function setOutput(o) {
		if (o === currentOut) return;
		currentOut = o;
		root.setAttribute('data-out', o);
		Array.prototype.forEach.call(outButtons, function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-out-pick') === o ? 'true' : 'false'); });
	}

	/* hover: which atlas region is under the pointer */
	var hover = -1;
	/* two slots, so the region the pointer has just left can settle while the next one rises */
	var slots = [{ id: -9, x: 0, v: 0, on: 0 }, { id: -9, x: 0, v: 0, on: 0 }];
	function liftTo(id) {
		var s = slots[0].id === id ? slots[0] : slots[1].id === id ? slots[1] : null;
		slots[0].on = slots[1].on = 0;
		if (id < 0) return;
		if (!s) { s = slots[0].x <= slots[1].x ? slots[0] : slots[1]; s.id = id; s.x = s.v = 0; }
		s.on = 1;
	}
	/* is this nucleus lit at the moment? (the same waves as in the shader) */
	function glowing(b) {
		var v = b.resp[current], o = b.resp[INPUTS + (halted ? HALT : currentOut)], w = time * RATE;
		if (reduce) return v >= 0 || o >= 0;
		function since(u) { var x = (w - u * 0.5) % 1; return x < 0 ? x + 1 : x; }
		return (v >= 0 && since(v % 1) < 0.22) || (o >= 0 && since(OUT0 + OUTK * (o % 1)) < 0.10);
	}
	function pick(rot) {
		var best = -1, bz = -9, aspect = W / H, near = 9 * unit();
		for (var i = 0; i < N; i++) {
			var b = brain[i];
			/* a nucleus can be pointed at, through the cortex, while it is lit */
			if (b.deep ? !b.core || !glowing(b) : rot[2] * b.n[0] + rot[5] * b.n[1] + rot[8] * b.n[2] < 0.12) continue;
			var p = b.p;
			var z = rot[2] * p[0] + rot[5] * p[1] + rot[8] * p[2], w = 5.4 - z;
			var x = ((rot[0] * p[0] + rot[3] * p[1] + rot[6] * p[2]) * 3.4 * zoom / w / aspect + center[0] + 1) * 0.5 * W - mousePx[0];
			if (x > near || x < -near) continue;
			var y = (1 - (rot[1] * p[0] + rot[4] * p[1] + rot[7] * p[2]) * 3.4 * zoom / w - center[1] - shiftY) * 0.5 * H - mousePx[1];
			if (b.deep) z += 9;
			if (x * x + y * y < near * near && z > bz) { bz = z; best = i; }
		}
		return best >= 0 && brain[best].dim ? -1 : best; /* medial wall and insula hide what is behind them */
	}
	function showTip(i) {
		if (!tip) return;
		var name = i < 0 ? null : REGIONS[brain[i].label];
		if (!name || !name[0]) { tip.hidden = true; return; }
		var b = brain[i], zh = root.getAttribute('data-lang') === 'zh';
		var isLeft = b.p[0] > 0;
		if (zh) tip.textContent = (isLeft ? '左侧' : '右侧') + name[1];
		else tip.textContent = (isLeft ? 'Left ' : 'Right ') + name[0].charAt(0).toLowerCase() + name[0].slice(1);
		tip.style.transform = 'translate(' + Math.round(mousePx[0] + 14 * unit()) + 'px,' + Math.round(mousePx[1] + 16 * unit()) + 'px)';
		tip.hidden = false;
	}

	var born = performance.now();
	var last = performance.now(), time = 't' in params ? params.t : 0;
	function frame(now) {
		var dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		/* some phone browsers settle the size of the viewport after the page has loaded, without a resize event */
		if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
		if (!frozen && !reduce) time += dt;

		if (!frozen && !reduce) {
			if (now > manualUntil) {
				if (manualUntil) { /* resume the cycle from the nearest point */
					clock = morph < 0.5 ? 0 : HOLD_A + MOVE;
					manualUntil = 0;
				}
				clock += dt;
				/* eased, so the cycle picks the slider up where the reader left it */
				morph += (auto(clock) - morph) * Math.min(1, dt * 5);
				goal = -1;
			}
		}
		if (goal >= 0) morph += (goal - morph) * Math.min(1, dt * 4);
		if (slider && (now > manualUntil || goal >= 0)) {
			var v = Math.round(morph * 1000);
			if (v !== shown) { slider.value = v; shown = v; }
		}
		root.setAttribute('data-scene', morph < 0.5 ? 'brain' : 'net');

		var wave = time * RATE;
		setModality(picked >= 0 ? picked : inputAt(Math.floor(wave / 2)));
		/* switch outputs half a wave late, just before the signal reaches them */
		var turnOut = Math.max(0, Math.floor(wave - 0.45)), out = pickedOut >= 0 ? pickedOut : outputAt(turnOut);
		halted = out === HALT || (out === 0 && !('out' in params) && !reduce && haltAt(turnOut));
		setOutput(out === HALT ? 0 : out);
		for (var o = 0; o < 3; o++) outw[o] += ((o === (halted ? HALT : currentOut) ? 1 : 0) - outw[o]) * (frozen ? 1 : 0.10);
		for (var m = 0; m < INPUTS; m++) mod[m] += ((m === current ? 1 : 0) - mod[m]) * (frozen ? 1 : 0.10);

		if (!dragging) {
			yaw += vy; pitch = Math.max(-1.1, Math.min(1.1, pitch + vp));
			vy *= 0.94; vp *= 0.94;
		}
		mouseOn += (mouseTarget - mouseOn) * 0.08;

		var turn = morph * morph * (3 - 2 * morph);
		/* spring back from a pull; the text follows it fully, the scene a little less */
		if (!pullHeld && (pull || pullV)) {
			pullV += (-180 * pull - 19 * pullV) * dt;
			pull = Math.max(-1.3 * PULL_MAX, Math.min(1.3 * PULL_MAX, pull + pullV * dt));
			if (Math.abs(pull) < 0.05 && Math.abs(pullV) < 2) pull = pullV = 0;
		}
		var pr = Math.round(pull * 10) / 10;
		if (pr !== pullShown) { root.style.setProperty('--pull', pr + 'px'); pullShown = pr; }
		shiftY = -1.2 * pull / H - dropNet * turn;
		var settle = frozen || reduce ? 1 : 1 - Math.pow(1 - Math.min(1, (now - born) / 1200), 3);
		zoom = (zoomBrain + (zoomNet - zoomBrain) * turn) * (1 - 0.0006 * Math.abs(pull)) * (0.93 + 0.07 * settle);
		var a = YAW0 + 0.10 * turn + yaw + (reduce ? 0 : (0.24 - 0.08 * turn) * Math.sin(time * 0.17)), b = PITCH0 + pitch + (reduce ? 0 : 0.05 * Math.sin(time * 0.23));
		var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
		/* R = Rx(b) * Ry(a), column-major */
		var rot = [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca];

		if (moved || hover >= 0) {
			moved = false;
			var hit = (morph < 0.08 && !dragging && mouseTarget) ? pick(rot) : -1;
			hover = hit < 0 ? -1 : brain[hit].rid;
			liftTo(hover);
			showTip(hit);
		}
		slots.forEach(function (s) {
			if (frozen || reduce) { s.x = s.on; s.v = 0; return; }
			/* a spring with a little overshoot on the way up */
			s.v += (240 * (s.on - s.x) - (s.on ? 20 : 30) * s.v) * dt;
			s.x = Math.max(0, s.x + s.v * dt);
			if (!s.on && s.x < 0.002) { s.x = s.v = 0; s.id = -9; }
		});

		theme();
		gl.depthMask(true);
		gl.colorMask(true, true, true, true);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		gl.uniformMatrix3fv(U.u_rot, false, rot);
		gl.uniform1f(U.u_morph, morph);
		gl.uniform1f(U.u_time, time);
		gl.uniform1f(U.u_wave, wave);
		gl.uniform1f(U.u_still, reduce ? 1 : 0);
		gl.uniform1f(U.u_dark, dark ? 1 : 0);
		gl.uniform1f(U.u_aspect, W / H);
		var un = unit();
		gl.uniform1f(U.u_px, dpr * un * Math.max(0.8, Math.min(1.25, H / un / 820)));
		gl.uniform1f(U.u_zoom, zoom);
		gl.uniform1f(U.u_mouseOn, mouseOn);
		gl.uniform2f(U.u_hover, slots[0].id, slots[1].id);
		gl.uniform2f(U.u_lift, slots[0].x, slots[1].x);
		var c0 = centres[slots[0].id] || [0, 0, 0], c1 = centres[slots[1].id] || [0, 0, 0];
		gl.uniform3f(U.u_hc0, c0[0], c0[1], c0[2]);
		gl.uniform3f(U.u_hc1, c1[0], c1[1], c1[2]);
		gl.uniform2f(U.u_center, center[0], center[1] + shiftY);
		gl.uniform2f(U.u_mouse, mouse[0], mouse[1]);
		gl.uniform4f(U.u_mod, mod[0], mod[1], mod[2], mod[3]);
		gl.uniform3f(U.u_out, outw[0], outw[1], outw[2]);
		var sig = [0, 0, 0];
		for (var sm = 0; sm < INPUTS; sm++) for (var sc = 0; sc < 3; sc++) sig[sc] += mod[sm] * COLORS[sm][sc];
		gl.uniform3f(U.u_sig, sig[0], sig[1], sig[2]);
		if (morph < 0.999) {
			gl.uniform1f(U.u_pass, 1);
			gl.disable(gl.BLEND);
			gl.colorMask(false, false, false, false);
			gl.depthFunc(gl.LESS);
			gl.drawArrays(gl.POINTS, 0, N);
			gl.colorMask(true, true, true, true);
		}
		gl.uniform1f(U.u_pass, 0);
		gl.enable(gl.BLEND);
		gl.depthMask(false);
		gl.depthFunc(gl.LEQUAL);
		gl.drawArrays(gl.POINTS, 0, N);
		requestAnimationFrame(frame);
	}
	requestAnimationFrame(frame);
	root.classList.add('gl-ready');

	/* a lost context (common on phones after the tab was in the background) is rebuilt by reloading */
	canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); root.classList.remove('gl-ready'); });
	canvas.addEventListener('webglcontextrestored', function () { location.reload(); });

	} /* start */
})();
