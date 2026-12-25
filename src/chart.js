// The plot area. All work with the Plotly.js library is in this file.
//
// A curve is a plain object:
//   name        - text in the legend
//   axisTitle   - curves with the same axisTitle share one y-axis
//   type        - "line", "scatter" or "column"
//   color, lineThickness, markerSymbol, markerSize
//   visible     - false when the curve is hidden
//   dataPoints  - array of {x, y, indexLabel}; indexLabel is optional
//
// Change the curves as you need, and then call draw().

class FitChart {
	constructor(divId, handlers) {
		this.div = document.getElementById(divId);
		this.handlers = handlers; // onZoom(xMin, xMax), onReset(), onHover(x), onLegendClick(curve)
		this.curves = [];
		this.xTitle = "";
		this.zoomMode = "x"; // "x", "y", "xy"
		this.dragMode = "zoom"; // "zoom", "pan"
		this.xRange = null; // null means everything
		this.yRanges = {}; // axisTitle -> [min, max], only if zoomed by y

		this.config = {
			responsive: true,
			displaylogo: false,
			displayModeBar: true,
			doubleClick: false, // it is processed below
			modeBarButtons: [
				["toImage", "zoom2d", "pan2d", {
					name: "reset",
					title: "Reset zoom",
					icon: Plotly.Icons.home,
					click: () => this.resetZoom()
				}]
			]
		};
		this.draw([], "");

		this.div.on("plotly_relayout", e => this.onRelayout(e));
		this.div.on("plotly_doubleclick", () => this.resetZoom());
		this.div.on("plotly_hover", e => this.handlers.onHover(e.points[0].x));
		this.div.on("plotly_legendclick", e => {
			this.handlers.onLegendClick(this.curves[e.curveNumber]);
			return false; // switch off the reaction of Plotly
		});
		this.div.on("plotly_legenddoubleclick", () => false);
	}

	draw(curves, xTitle) {
		this.curves = curves;
		this.xTitle = xTitle;
		const axisTitles = this.axisTitles();
		Plotly.react(this.div, curves.map((c, k) => this.makeTrace(c, k, axisTitles)),
			this.makeLayout(axisTitles), this.config);
	}

	redraw() {
		this.draw(this.curves, this.xTitle);
	}

	setZoomMode(mode) {
		this.zoomMode = mode;
		this.redraw();
	}

	// forget the zoom, but do not draw
	clearZoom() {
		this.xRange = null;
		this.yRanges = {};
	}

	resetZoom() {
		this.clearZoom();
		this.redraw();
		this.handlers.onReset();
	}

	axisTitles() {
		return [...new Set(this.curves.map(c => c.axisTitle))];
	}

	// the user has zoomed, moved the plot, or pressed a button above it
	onRelayout(e) {
		if (e.dragmode) this.dragMode = e.dragmode;
		let zoomed = false;
		if ("xaxis.range[0]" in e) {
			this.xRange = [e["xaxis.range[0]"], e["xaxis.range[1]"]];
			zoomed = true;
		}
		this.axisTitles().forEach((title, k) => {
			const axis = "yaxis" + (k == 0 ? "" : k + 1);
			if (axis + ".range[0]" in e) {
				this.yRanges[title] = [e[axis + ".range[0]"], e[axis + ".range[1]"]];
				zoomed = true;
			}
		});
		if (zoomed) {
			this.redraw();
			const [xMin, xMax] = this.xRange || [-Infinity, Infinity];
			this.handlers.onZoom(xMin, xMax);
		}
	}

	makeTrace(curve, k, axisTitles) {
		const kAxis = axisTitles.indexOf(curve.axisTitle);
		const numberOrNull = v => Number.isFinite(v) ? v : null; // null makes a gap in the line
		const trace = {
			name: curve.name,
			x: curve.dataPoints.map(p => numberOrNull(p.x)),
			y: curve.dataPoints.map(p => numberOrNull(p.y)),
			yaxis: "y" + (kAxis == 0 ? "" : kAxis + 1),
			visible: curve.visible === false ? "legendonly" : true,
			showlegend: true
		};
		if (curve.type === "column") {
			trace.type = "bar";
			trace.marker = { color: curve.color };
			trace.offsetgroup = "curve" + k; // columns stand side by side
			return trace;
		}
		trace.type = "scatter";
		trace.line = { color: curve.color, width: curve.lineThickness };
		trace.marker = { color: curve.color, symbol: curve.markerSymbol, size: curve.markerSize };
		if (curve.type === "scatter") {
			trace.mode = "markers+text";
			trace.text = curve.dataPoints.map(p => p.indexLabel || "");
			trace.textposition = "top center";
		} else {
			trace.mode = curve.markerSize > 0 ? "lines+markers" : "lines";
		}
		return trace;
	}

	makeLayout(axisTitles) {
		const layout = {
			dragmode: this.dragMode,
			hovermode: "x",
			hoverlabel: { namelength: -1 },
			margin: { l: 10, r: 10, t: 40, b: 40 },
			font: { size: 14 },
			barmode: "group",
			showlegend: true,
			legend: { orientation: "h", x: 0, y: -0.15, yanchor: "top" },
			xaxis: {
				type: "linear",
				title: { text: this.xTitle },
				gridcolor: "#eeeeee",
				zeroline: false,
				automargin: true,
				hoverformat: ".3~f",
				fixedrange: !this.zoomMode.includes("x"),
				...this.crosshair("x")
			}
		};
		if (this.xRange) layout.xaxis.range = this.xRange;

		// axes stand by turns on the left and on the right
		axisTitles.forEach((title, k) => {
			const curve = this.curves.find(c => c.axisTitle === title);
			const axis = {
				type: "linear",
				title: { text: title },
				tickmode: "auto", // round numbers on every axis
				side: k % 2 == 0 ? "left" : "right",
				showline: true,
				linecolor: curve.color,
				showgrid: k == 0,
				gridcolor: "#eeeeee",
				zeroline: false,
				automargin: true,
				hoverformat: ".2~f",
				fixedrange: !this.zoomMode.includes("y"),
				...this.crosshair("y")
			};
			if (k > 0) axis.overlaying = "y";
			if (k > 1) {
				axis.anchor = "free";
				axis.autoshift = true;
			}
			const range = this.yRanges[title] || this.yRangeInZoom(title);
			if (range) axis.range = range;
			layout["yaxis" + (k == 0 ? "" : k + 1)] = axis;
		});
		return layout;
	}

	crosshair(axisName) {
		return {
			showspikes: this.zoomMode.includes(axisName),
			spikemode: "across",
			spikesnap: "data",
			spikethickness: 1,
			spikedash: "dot",
			spikecolor: "#000000"
		};
	}

	// after a zoom by x the y-axis has to fit only the points which are seen
	yRangeInZoom(title) {
		if (!this.xRange) return null;
		const [xMin, xMax] = this.xRange;
		let min = Infinity,
			max = -Infinity;
		for (let curve of this.curves) {
			if (curve.axisTitle !== title || curve.visible === false) continue;
			if (curve.type === "column") return null; // columns have to start from zero
			for (let p of curve.dataPoints) {
				if (p.x >= xMin && p.x <= xMax && Number.isFinite(p.y)) {
					min = Math.min(min, p.y);
					max = Math.max(max, p.y);
				}
			}
		}
		if (min > max) return null;
		const gap = (max - min) * 0.05 || 1;
		return [min - gap, max + gap];
	}
}
