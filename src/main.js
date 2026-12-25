// Add an event listener of DOMContentLoaded to the whole document and call an anonymous function.
// You can then wrap your code in that function's brackets
// and it will execute once loading is complete.

document.addEventListener('DOMContentLoaded', function () {

	//console.log('Aloha');

	//"use strict";

	//============ Utilities ======================================================//
	const swap = (arr, x, y) => [arr[x], arr[y]] = [arr[y], arr[x]];
	const calcMiddle = (x, y) => ~~((x + y) / 2);

	function median(arr) {
		let low = 0;
		let high = arr.length - 1;
		let middle, ll, hh;
		let median = calcMiddle(low, high);

		while (true) {
			if (high <= low) { // One element only
				return arr[median];
			}

			if (high == low + 1) { // Two elements only
				if (arr[low] > arr[high])
					swap(arr, low, high);
				return arr[median];
			}

			// Find median of low, middle and high items; swap into position low
			middle = calcMiddle(low, high);
			if (arr[middle] > arr[high]) swap(arr, middle, high);
			if (arr[low] > arr[high]) swap(arr, low, high);
			if (arr[middle] > arr[low]) swap(arr, middle, low);

			// Swap low item (now in position middle) into position (low+1)
			swap(arr, middle, low + 1);

			// Nibble from each end towards middle, swapping items when stuck
			ll = low + 1;
			hh = high;
			while (true) {
				do ll++; while (arr[low] > arr[ll]);
				do hh--; while (arr[hh] > arr[low]);

				if (hh < ll)
					break;

				swap(arr, ll, hh);
			}

			// Swap middle item (in position low) back into correct position
			swap(arr, low, hh);

			// Re-set active partition
			if (hh <= median)
				low = ll;
			if (hh >= median)
				high = hh - 1;
		}
	}

	function averfilter(a, bin) {
		var bin2p1 = 1 + 2 * bin,
			n = a.length;
		var af = [];
		for (var i = 0; i < n; i++) {
			var s = 0;
			for (var k = 0; k < bin2p1; k++) {
				var ipk = i + k - bin;
				s += ipk >= 0 ? (ipk < n ? a[ipk] : a[n - 1]) : a[0];
			}
			af.push(s / bin2p1);
		}
		return af;
	}


	function medfilter(a, bin) {
		var bin2p1 = 1 + 2 * bin,
			n = a.length;
		var dm = Array(bin2p1).fill(a[0]);
		var af = [];
		for (var i = 0; i < n; i++) {
			for (var k = 0; k < bin2p1; k++) {
				var ipk = i + k - bin;
				dm[k] = (ipk >= 0 ? (ipk < n ? a[ipk] : a[n - 1]) : a[0]);
			}
			af.push(median(dm));
		}
		return af;
	}

	function randomColorFactor() {
		return Math.round(Math.random() * 255);
	}

	function randomColor(opacity) {
		return (
			"rgba(" +
			randomColorFactor() +
			"," +
			randomColorFactor() +
			"," +
			randomColorFactor() +
			"," +
			(opacity || ".3") +
			")"
		);
	}
	//============ Utilities ======================================================//

	//============ Global variables  ======================================================//
	//var filename = '';
	var fitdataObj = {};
	var fitdata = {};
	var activityLabel = '';
	var cleanPlotFlag = true;
	var fReader = new FileReader();
	const fitParser = new FitParser({
		force: true,
		speedUnit: 'km/h',
		lengthUnit: 'm',
		temperatureUnit: 'celsius',
		elapsedRecordField: true,
		mode: 'list',
	});

	const tklParser = new TklParser();

	// curves on the plot, see chart.js
	var chartdata = [];
	var xTitle = "";

	var yOptions = {
		distance: [],
		timestamp: ["lap_avg_heart_rate", "lap_time"],
		lap_number: []
	};
	var xaxisLabel = {
		distance: "distance, km",
		timestamp: "time from the start, hours",
		lap_number: "lap number"
	};


	var chart = new FitChart("plotarea", {
		onZoom: updateMapSegment,
		onReset: resetMapSegment,
		onHover: updateMapPosition,
		onLegendClick: legendClick
	});

	var activeCurve; // the curve which is changed in the popup window

	// variables for working with the map 
	var Ltracks = [];
	var Lpopups = [];
	var mapPosition = {},
		mapSegment = {},
		mapSegmentInfo = {},
		withGPS;
	//============ Global variables  ======================================================//

	function automodePlot(yaxisshow) {
		// input parameter  yaxisshow is array containing y to show on the plot
		// not all y might be in yOptions,the existing are collected in yadded
		let yadded = [];
		let ylist = document.getElementById('ylist');
		if (document.getElementById('openmode').value === "automode") {
			chartdata = chartdata || [];
			if (chartdata.length > 0) {
				chartdata.forEach(c => {
					let y = c.name.split(" ")[0];
					if (!yadded.includes(y)) yadded.push(y)
				});
			} else {
				let x = document.getElementById('xaxis').value;
				yaxisshow.forEach(y => {
					if (yOptions[x].includes(y)) yadded.push(y)
				});
			}
			yadded.forEach(y => {
				ylist.value = y;
				ylist.dispatchEvent(new Event('change'));
			});
		}
		return yadded.length;
	}


	function getDataFromFit(fitdatalocal, fieldx, fieldy) {
		var dataPoints = [];
		if (fieldx === "timestamp" && fieldy.slice(0, 3) === "lap") {
			for (let k = 0; k < fitdatalocal.laps.length; k++) {
				dataPoints.push({
					x: fitdatalocal.laps[k].start_time,
					y: (fieldy === "lap_avg_heart_rate") ?
						fitdatalocal.laps[k].avg_heart_rate : fitdatalocal.laps[k].total_elapsed_time,
					//y: k,
					indexLabel: (k % 4 == 0) ? k.toString() : ""
				});
			}
			return dataPoints;
		}
		if (fieldx === "lap_number") {
			for (let k = 0; k < fitdatalocal.laps.length; k++) {
				dataPoints.push({
					x: k,
					y: fitdatalocal.laps[k][fieldy],
				});
			}
			return dataPoints;
		}
		if (fieldx === "time_hrv") {
			for (let k = 0; k < fitdatalocal.hrv.length; k++) {
				dataPoints.push({
					x: fitdatalocal.hrv[k][fieldx],
					y: fitdatalocal.hrv[k][fieldy],
				});
			}
			return dataPoints;
		}
		if (fieldx === "time_RR") {
			for (let k = 0; k < fitdatalocal.hrvRR.length; k++) {
				dataPoints.push({
					x: fitdatalocal.hrvRR[k][fieldx],
					y: fitdatalocal.hrvRR[k][fieldy],
				});
			}
			return dataPoints;
		}
		if (fieldx === "time_breath") {
			for (let k = 0; k < fitdatalocal.hrvBreath.length; k++) {
				dataPoints.push({
					x: fitdatalocal.hrvBreath[k][fieldx],
					y: fitdatalocal.hrvBreath[k][fieldy],
				});
			}
			return dataPoints;
		}
		if (fieldy === "breath_rate" && fieldx === "timestamp") {
			for (let k = 0; k < fitdatalocal.hrvBreath.length; k++) {
				dataPoints.push({
					x: fitdatalocal.hrvBreath[k]["time_breath"],
					y: fitdatalocal.hrvBreath[k]["breath_rate"],
				});
			}
			return dataPoints;
		}
		if (fieldx === "distance" || fieldx === "timestamp") {
			for (let k in fitdatalocal.records) {
				let x = fitdatalocal.records[k][fieldx];
				if (!isNaN(x)) {
					dataPoints.push({
						x: x,
						y: fitdatalocal.records[k][fieldy]
					});
				}
			}
			return dataPoints;
		}
	}

	document.getElementById('xaxis').onchange = function (e) {
		let xaxis = this.value;
		let ylist = document.getElementById("ylist");
		let yold = ylist.value;
		if (cleanPlotFlag) document.getElementById('clean').dispatchEvent(new Event('click'));
		// assign ylist options depending on xaxis	
		ylist.options.length = 0;
		yOptions[xaxis].forEach(b => {
			ylist.options.add(new Option(b, b));
		});
		if (yold && yOptions[xaxis].includes(yold)) ylist.value = yold;
		cleanPlotFlag = (cleanPlotFlag || true);
		xTitle = xaxisLabel[xaxis] || xaxis;
		document.getElementById('update').dispatchEvent(new Event('click'));
	}

	document.getElementById('ylist').onchange = function (e) {
		let yobj = document.getElementById('ylist');
		let xobj = document.getElementById('xaxis');
		let color = randomColor(1);
		if (!chartdata.some(c => c.axisTitle === yobj.value)) {
			switch (yobj.value) {
				case "heart_rate":
					color = "#ff0000";
					break;
				case "pace":
					color = "#0000ff";
					break;
				case "HRE":
					color = "#00ff00";
					break;
				default:
			}
		}
		let chartdataType = "line",
			markerSymbol = "circle",
			markerSize = 0;
		if (yobj.value.slice(0, 3) === "lap" && xobj.value === "timestamp") {
			chartdataType = "scatter";
			markerSymbol = "triangle-up";
			markerSize = 8;
		}
		if ((yobj.value.slice(0, 1) === "v" && xobj.value === "time_hrv") ||
			(yobj.value.slice(-2) === "RR")) {
			//chartdataType = "scatter";
			markerSymbol = "square";
			markerSize = 4;
		}
		if (xobj.value === "lap_number") {
			chartdataType = "column";
		}
		chartdata = chartdata || [];
		chartdata.push({
			color: color,
			lineThickness: 0.5,
			type: chartdataType, //"line", // "scatter"
			markerSymbol: markerSymbol,
			markerSize: markerSize,
			visible: true,
			name: yobj.value + " " + activityLabel,
			axisTitle: yobj.value,
			dataPoints: getDataFromFit(fitdata, xobj.value, yobj.value)
		});

		chart.draw(chartdata, xTitle);
	}

	// popup windows to change line properties: color, thickness
	var modal = document.getElementById("myModal");
	document.getElementById("lineThickness").onchange = function () {
		activeCurve.lineThickness = Number(this.value);
		chart.redraw();
	}
	document.getElementById("lineColοr").oninput = function () {
		activeCurve.color = this.value;
		chart.redraw();
	}
	window.onclick = function (event) {
		if (event.target == modal) {
			modal.style.display = "none";
		}
	}
	var span = document.getElementsByClassName("close")[0].onclick = function () {
		modal.style.display = "none";
	}
	// popup windows to change line properties: color, thickness


	function averageInRange(dataPoints, xMin, xMax) {
		let sum = 0,
			npts = 0;
		for (let point of dataPoints) {
			if (point.x >= xMin && point.x <= xMax && Number.isFinite(point.y)) {
				sum += point.y;
				npts++;
			}
		}
		return npts > 0 ? sum / npts : NaN;
	}

	// show the zoomed part of the track on the map, and the averages over it
	function updateMapSegment(xMin, xMax) {
		if (chartdata.length == 0) return;
		const xname = document.getElementById('xaxis').value;
		const showMapSegmentFlag = !["lap_number", "time_hrv", "time_RR", "time_breath"].includes(xname);
		if (!showMapSegmentFlag) return;
		if (withGPS) mapSegment.setLatLngs([
			[]
		]);
		for (let k in fitdata.records) {
			let record = fitdata.records[k];
			if (record[xname] >= xMin && record[xname] <= xMax) {
				if (withGPS && !(isNaN(record["position_lat"]) || isNaN(record["position_long"])))
					mapSegment.addLatLng([record["position_lat"], record["position_long"]]);
			}
		}

		// every curve is averaged over its own points,
		// because curves from different files have different numbers of points
		let averinfo = ""; //"Parameter  Average";
		for (let curve of chartdata) {
			if (curve.type === "scatter") continue;
			let average = averageInRange(curve.dataPoints, xMin, xMax);
			averinfo = averinfo + "<b>" + curve.name + "</b>: " +
				(isNaN(average) ? "no data" : average.toFixed(2)) + "<br/>";
		}
		// the active file may have no track in the zoomed range
		const popupPosition = mapSegment.getBounds().isValid() ? mapSegment.getCenter() : mymap.getCenter();
		mapSegmentInfo = L.popup({
				autoClose: true
			}).setLatLng(popupPosition)
			.setContent(averinfo).openOn(mymap);
	}

	function resetMapSegment() {
		if (withGPS) mapSegment.setLatLngs([
			[]
		]);
	}

	// move the marker to the point of the active track which is the nearest to the given x
	function updateMapPosition(xgiven) {
		if (!withGPS) return;
		const xname = document.getElementById('xaxis').value;
		let nearest = null;
		for (let record of fitdata.records) {
			if (isNaN(record[xname]) || isNaN(record["position_lat"]) || isNaN(record["position_long"])) continue;
			if (nearest === null || Math.abs(record[xname] - xgiven) < Math.abs(nearest[xname] - xgiven))
				nearest = record;
		}
		if (nearest !== null) mapPosition.setLatLng([nearest["position_lat"], nearest["position_long"]]);
	}

	function legendClick(curve) {
		switch (document.getElementById('legendaction').value) {
			case "hide_show":
				curve.visible = !curve.visible;
				break;

			case "change":
				activeCurve = curve;
				modal.style.display = "block";
				var color = curve.color,
					hexcolor;
				if (color[0] == "#") {
					hexcolor = color;
				} else {
					const rgba = color.replace(/^rgba?\(|\s+|\)$/g, '').split(',');
					hexcolor = `#${((1 << 24) + (parseInt(rgba[0]) << 16) + (parseInt(rgba[1]) << 8) + parseInt(rgba[2])).toString(16).slice(1)}`;
				}
				document.getElementById("lineColοr").value = hexcolor;
				document.getElementById("lineThickness").value = curve.lineThickness;
				break;

			case "remove_curve":
				chartdata.splice(chartdata.indexOf(curve), 1);
				break;

			case "filter_curve":
				var medfil1bin = document.getElementById('medfil1bin').value;
				var averfil1bin = document.getElementById('averfil1bin').value;
				var yold = curve.name;
				var y = curve.dataPoints.map(p => p.y);
				var yfiltered = averfilter(medfilter(y, medfil1bin), averfil1bin);
				curve.dataPoints.forEach((p, i) => {
					p.y = yfiltered[i];
				});
				curve.lineThickness = 2;
				curve.name = yold + " filter " + medfil1bin + "/" + averfil1bin;

				document.getElementById('ylist').value = yold.split(" ")[0];
				document.getElementById('ylist').dispatchEvent(new Event('change'));

				document.getElementById('medfil1bin').value = 0;
				document.getElementById('averfil1bin').value = 0;
				document.getElementById('legendaction').value = "hide_show";
				break;
			default:
		}
		chart.redraw();
	}

	var mymap = L.map('map');
	if (navigator.onLine) {
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
		}).addTo(mymap);
		// or with mapbox
		//const mapbox_access_token = 'YOUR_MAPBOX_TOKEN';
		//L.tileLayer('https://api.mapbox.com/styles/v1/{id}/tiles/{z}/{x}/{y}?access_token=' + mapbox_access_token, 
		//{
		//	attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors, <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC-BY-SA</a>, Imagery © <a href="https://www.mapbox.com/">Mapbox</a>',
		//	maxZoom: 18,
		//	id: 'mapbox/streets-v11',
		//}).addTo(mymap);
	}

	document.getElementById('myfile').onchange = function () {
		const file = this.files[0];
		const filename = file.name;
		//console.log(filename);
		const files = document.getElementById("files");
		files.options.add(new Option("filename", filename));
		files.value = filename;
		fReader.readAsArrayBuffer(file);
	}

	fReader.onload = function (e) {
		let blob = e.target.result; // it contains an ArrayBuffer
		parseBLOB(blob);
	}

	function errorNoFile(error, filename, errorId) {
		let name = filename.replace(/LevelUp/g, '/../').replace("plus", "+");
		let files = document.getElementById("files");
		files.options.remove(files.selectedIndex);
		console.log(error);
		switch (errorId) {
			case 1:
				alert("ERROR\nProbably file:\n" + name + "\ndoes not exist");
				break;
			case 2:
				alert("ERROR\nProbably file:\n" + name + "\ncorrupted");
				break;
			default:
				alert("ERROR\nfile:\n" + name);
				break;
		}
	}

	function parseBLOB(blob) {
		var parser;
		const filename = document.getElementById("files").value;
		if (filename.slice(-4).toLowerCase() === ".fit") parser = fitParser;
		if (filename.slice(-4).toLowerCase() === ".tkl") parser = tklParser;
		let timeStartParsing = performance.now();
		parser.parse(blob, function (error, data) {
			if (error) {
				errorNoFile(error, filename, 2);
				// remove the latest added options in the files				
			} else {
				let timeEndParsing = performance.now();
				console.log('file parsing takes: ' + parseFloat(timeEndParsing - timeStartParsing) + ' ms');
				//console.log(data);
				prepareFitData(data);
			}
		});
	}

	function prepareFitData(data) {
		activityLabel = new Date(data.sessions[0]["start_time"]).toISOString().slice(0, 10) + " " + data.sessions[0].sport;
		// time axis: hours passed since the first record
		const startTime = new Date(data.records[0].timestamp).getTime();
		const hoursFromStart = t => (new Date(t).getTime() - startTime) / 3600000;
		let paceFlag = false;
		let hreFlag = false;
		for (let k in data.records) {
			let record = data.records[k];
			data.records[k].timestamp = hoursFromStart(record.timestamp);
			data.records[k].distance = isNaN(record.distance) ? NaN : record.distance / 1000;
			paceFlag = paceFlag || ("speed" in record && !isNaN(record.speed)) ||
				("enhanced_speed" in record && !isNaN(record.enhanced_speed));
			if (paceFlag) {
				var speed = ("speed" in record && !isNaN(record.speed)) ? record.speed : record.enhanced_speed;
				data.records[k].pace = (speed > 0 ? 60 / speed : NaN);
				hreFlag = hreFlag || (paceFlag && "heart_rate" in record && !isNaN(record.heart_rate));
				if (hreFlag)
					data.records[k].HRE = (speed > 0 ? record.heart_rate * 60 / speed : NaN);
			}
		}
		paceFlag = false;
		hreFlag = false;
		for (let k in data.laps) {
			let record = data.laps[k];
			data.laps[k].start_time = hoursFromStart(record.start_time);
			paceFlag = paceFlag || ("avg_speed" in record && !isNaN(record.avg_speed)) ||
				("enhanced_avg_speed" in record && !isNaN(record.enhanced_avg_speed));
			if (paceFlag) {
				var speed = ("avg_speed" in record && !isNaN(record.avg_speed)) ? record.avg_speed : record.enhanced_avg_speed;
				data.laps[k].avg_pace = (speed > 0 ? 60 / speed : NaN);
				hreFlag = hreFlag || (paceFlag && "avg_heart_rate" in record && !isNaN(record.avg_heart_rate));
				if (hreFlag)
					data.laps[k].avg_HRE = (speed > 0 ? record.avg_heart_rate * 60 / speed : NaN);
			}
		}

		
		let existHRV = "hrv" in data && data.hrv.length > 0;
		if (existHRV) {
			// rewrite HRV,  create RR
			data.hrv = data.hrv || [];
			data.hrvRR = data.hrvRR || [];
			let kRR = 0;
			for (let k in data.hrv) {
				//let s=0;
				for (i = 0; i < data.hrv[k].time.length; i++) {
					const dataExist = (data.hrv[k].time[i] < 65); //  when = 65.325 - not a data
					if (dataExist) {
						const rr = data.hrv[k].time[i];
						const time_RR = kRR == 0 ? 0 : data.hrvRR[kRR - 1].time_RR + rr / 3600;
						data.hrvRR.push({
							time_RR: time_RR,
							vRR: rr,
							vCleanRR: rr,
							heart_rate: 60 / rr
						});
						kRR++;
						//s += rr;
						//data.hrv[k]["v" + i.toString()] = rr;
					}
				}
				//delete data.hrv[k]["time"];
				//data.hrv[k].time_hrv = (k == 0 ? 0:  data.hrv[k-1].time_hrv + s/(0+3600));
				//data.hrv[k].heart_rate = 60/data.hrv[k].v0;    //s;
			}

			// calculate breath_rate
			data.hrvBreath = data.hrvBreath || [];
			let k_old = 0;
			let sum_heart_rate = 0; // 60/data.hrvRR[k_old].vCleanRR;
			for (let k = 1; k < data.hrvRR.length - 1; k++) {
				let rrm1 = data.hrvRR[k - 1].vCleanRR;
				let rr = data.hrvRR[k].vCleanRR;
				let rrp1 = data.hrvRR[k + 1].vCleanRR;
				sum_heart_rate += 60 / data.hrvRR[k].vCleanRR;
				//data.hrvRR[k].vCleanRR  = (Math.abs(1-rr/((rrp1+rrm1)/2))) < 0.2 ? rr: (rrp1+rrm1)/2;
				if (rr > rrm1 && rr >= rrp1) {
					//if (rr < 0.8*(rrp1+rrm1)) {
					//if(k_old < 0) {
					//	kold = k;
					//} else {
					data.hrvRR[k].breath_rate_RR = 1 / 60 / (data.hrvRR[k].time_RR - data.hrvRR[k_old].time_RR);
					//if(k_old == 0) data.hrvRR[0].breath_rate_RR = data.hrvRR[k].breath_rate_RR;
					data.hrvBreath.push({
						time_breath: data.hrvRR[k].time_RR,
						breath_rate_RR: data.hrvRR[k].breath_rate_RR,
						breath_rate: null,
						heart_rate: sum_heart_rate / (k - k_old)
					});
					k_old = k;
					sum_heart_rate = 0; //60/data.hrvRR[k_old].vCleanRR;
					//}
					//} else {
					//	data.hrvRR[k].vCleanRR = (rrp1+rrm1)/2;
					//}

				}
			}

			// moving average for breath_rate
			var y = [];
			for (var i = 0; i < data.hrvBreath.length; i++) {
				y.push(data.hrvBreath[i].breath_rate_RR);
			}
			var yfiltered = averfilter(y, 30);
			for (var i = 0; i < y.length; i++) {
				data.hrvBreath[i].breath_rate = yfiltered[i]
			}
		}


		console.log(data);
		fitdata = data;

		// define yOptions for ylist dropbox
		let noXaxisFlag = (document.getElementById('xaxis').options.length == 0);
		let yOptionsHere = [];
		let xAxisOptions ={ distance: "records", timestamp: "records", lap_number: "laps"};
		if (existHRV) {
			xAxisOptions.time_RR = "hrvRR";
			xAxisOptions.time_breath = "hrvBreath";
		}
		for (let [ykey, yrecords] of Object.entries(xAxisOptions)) {
			if (noXaxisFlag) document.getElementById('xaxis').options.add(new Option(ykey, ykey));
			for (let datarow of data[yrecords]) {
				for (let [key, value] of Object.entries(datarow)) {
					yOptionsHere[ykey] = yOptionsHere[ykey] || [];
					if (!yOptionsHere[ykey].includes(key)) yOptionsHere[ykey].push(key);
				}
			}
			//yOptionsHere[ykey].sort();
		}
		yOptions = yOptionsHere;

		// forced add breath_rate for xaxis = timestamp
		yOptions["timestamp"].push("breath_rate");

		if (noXaxisFlag) document.getElementById('xaxis').value = "distance";
		cleanPlotFlag = noXaxisFlag;
		document.getElementById('xaxis').dispatchEvent(new Event('change'));

		const files = document.getElementById("files");
		const filename = files.options[files.selectedIndex].value;
		const filesText = activityLabel + " [" + filename.replace(/^.*[\\\/]/, '').slice(0, 10) + "..." + filename.slice(-4) + "]";
		files.options[files.selectedIndex].text = filesText;
		fitdataObj[filename] = {
			data: fitdata,
			yOptions: yOptions
		};

		prepareFitDataMap(fitdata);
	}

	function prepareFitDataMap(fitdata) {
		// now work with leaflet 
		let trackdata = [],
			latt_aver = 0,
			long_aver = 0,
			ncoor = 0;
		fitdata.records.forEach(element => {
			let x = element.position_lat;
			let y = element.position_long;
			if (!(isNaN(x) || isNaN(y))) {
				trackdata.push([x, y]);
				latt_aver += x;
				long_aver += y;
				ncoor++;
			}
		});
		withGPS = trackdata.length > 0;
		if (withGPS) {
			mymap.setView([latt_aver / ncoor, long_aver / ncoor], 14);
			let givencolors = ["blue", "green", "magenta", "brown", "purple", "olive", "cyan"];
			let k = Ltracks.length % givencolors.length;
			let track = L.polyline(trackdata, {
				color: givencolors[k]
			}).addTo(mymap);
			Ltracks.push(track);

			const label = new Date(fitdata.sessions[0]["start_time"]).toISOString().slice(0, 10) +
				" " + fitdata.sessions[0].sport;
			//console.log(label);
			Lpopups.push(
				L.popup({
					autoClose: false
				}).setLatLng(trackdata[Math.round(Math.random() * (trackdata.length - 1) / 2)])
				.setContent(label).openOn(mymap)
			);


			if (!mymap.hasLayer(mapPosition)) {
				mapPosition = L.circleMarker(trackdata[0], {
					color: 'red',
					fillColor: '#f03',
					fillOpacity: 0.5,
					radius: 5
				}).addTo(mymap);
			} else {
				mapPosition.bringToFront();
			}

			if (!mymap.hasLayer(mapSegment)) {
				mapSegment = L.polyline([
					[]
				], {
					color: "red",
					weight: 5
				}).addTo(mymap);
			} else {
				mapSegment.bringToFront();
			}
		} else {
			var faketrack = [ // fake segment to get popup with averaged
				[35.156025, 33.3766633], // Nicosia
				//[55.752121, 37.617664], // Moscow
				//[55.830431, 49.066081] // Kazan
			];
			mymap.setView(faketrack[0], 14);
			mapSegment = L.polyline(faketrack, {
				color: "red",
				weight: 5
			}).addTo(mymap);
		}

	};


	document.getElementById('update').onclick = function (e) {
		if (document.getElementById('openmode').value === "manualmode") {
			document.getElementById('ylist').dispatchEvent(new Event('change'));
		} else {
			automodePlot(["heart_rate", "pace", "HRE"]) == 0 ?
				(automodePlot(["speed"]) == 0 ?
					(automodePlot(["total_elapsed_time", "avg_heart_rate", "avg_HRE"]) == 0 ?
						(automodePlot(["avg_pace", "avg_heart_rate", "avg_HRE"]) == 0 ?
							automodePlot(["altitude"]) : null) : null) : null) : null;
		}
	}

	document.getElementById('zoom').onchange = function (e) {
		chart.setZoomMode(this.value);
	}

	document.getElementById('clean').onclick = function (e) {
		// reset zoom
		chart.clearZoom();
		document.getElementById('ylist').value = null;
		for (let k = chartdata.length - 1; k >= 0; k--) {
			chartdata.pop()
		}
		chart.draw(chartdata, xTitle);
	}

	document.getElementById('cleanMap').onclick = function (e) {
		if (withGPS) {
			Ltracks.forEach(b => {
				mymap.removeLayer(b)
			});
			Lpopups.forEach(b => {
				mymap.removeLayer(b)
			});
			mymap.removeLayer(mapSegmentInfo);
			mapSegment.setLatLngs([
				[]
			]);
		}
	}

	document.getElementById('reload').onclick = function (e) {
		setTimeout(function () {
			document.location.reload();
			//window.location.reload();
		}, 300);
	}

	document.getElementById("updateMap").onclick = function (e) {
		Object.values(fitdataObj).forEach(v => {
			prepareFitDataMap(v.data);
		})
	}

	document.getElementById("selectURL").onchange = function (e) {
		document.getElementById('downloadURL').value = this.value;
	}


	//var csrf_token = "";
	document.getElementById("download").onclick = function (e) {
		let fileUrl;
		// get_activity_summary
		// https://connect.garmin.com/proxy/activity-service/activity/6298180784 - gives summary as JSON
		// activity_details
		// https://connect.garmin.com/proxy/activity-service/activity/6298180784/details
		// strava
		// https://www.strava.com/activities/4813519589 // activity page
		// https://www.strava.com/activities/4813519589/export_original // download URL
		if (document.getElementById('downloadURL').value.indexOf("garmin") > 0)
			// garmin fit format;  was working  on 2021-03-06
			fileUrl = "https://connect.garmin.com/proxy/download-service/files/activity/xxxxxxxxxx";
		if (document.getElementById('downloadURL').value.indexOf("strava") > 0)
			// strava original fit format;  was working  on 2021-03-06
			fileUrl = "https://www.strava.com/activities/xxxxxxxxxx/export_original";
		let id = document.getElementById('downloadURL').value.split("/").slice(-1);
		//id = "6277409729" // garmin;
		//id = "6277409729" // garmin;
		//console.log(id);
		let downloadUrl = fileUrl.replace("xxxxxxxxxx", id);
		//console.log(downloadUrl);
		// to download the current id 
		window.location.href = downloadUrl;
		/*
		let response =  fetch(downloadUrl); //, {mode: "no-cors"});
		let blob =  response.arrayBuffer(); 
		let fileName = 'test.zip';
		window.requestFileSystem = window.requestFileSystem || window.webkitRequestFileSystem;
		window.requestFileSystem(window.TEMPORARY, 1024 * 1024, function (fs) {
			fs.root.getFile(fileName, { create: true }, function (fileEntry) {
				fileEntry.createWriter(function (fileWriter) {
					fileWriter.addEventListener("writeend", function () {
						window.location = fileEntry.toURL();
					}, false);
					fileWriter.write(blob, "_blank");
				}, function () { });
			}, function () { });
		}, function () { });					
		*/
		// https://github.com/johannesh83/garmin-connect-export/blob/master/gcexport.py
	}

	document.getElementById("files").onchange = function (e) {
		const filename = document.getElementById("files").value;
		if (filename in fitdataObj) {
			fitdata = fitdataObj[filename].data;
			yOptions = fitdataObj[filename].yOptions;
			activityLabel = new Date(fitdata.sessions[0]["start_time"]).toISOString().slice(0, 10) + " " + fitdata.sessions[0].sport;
			document.getElementById("openmode").value = "manualmode";
			cleanPlotFlag = false;
			document.getElementById("xaxis").dispatchEvent(new Event("change"));
		} else {
			makeXMLHttpRequest(filename);
		}
	}

	function httpRequestOnLoad() {
		if (this.readyState === 4) {
			if (this.status === 200) {
				const blob = new Uint8Array(this.response);
				parseBLOB(blob);
			}
			if (this.status === 404) {
				const filename = document.getElementById("files").value;
				errorNoFile("status 404", filename, 1);
			}
		}
	}

	const queryString = window.location.search;
	const urlParams = new URLSearchParams(queryString);
	if (urlParams.get('file') != null) {
		const filename = urlParams.get('file');
		const files = document.getElementById("files");
		files.options.add(new Option("filename", filename));
		files.value = filename;
		makeXMLHttpRequest(filename);
	}

	function makeXMLHttpRequest(filename) {
		//console.log(filename);    
		let filenamexhr = "./../" + filename.replace("plus", "+");
		let xhr = new XMLHttpRequest();
		xhr.onload = httpRequestOnLoad;
		xhr.open('GET', decodeURI(filenamexhr), true);
		xhr.responseType = 'arraybuffer';
		xhr.onerror = function (e) {
			console.log(error(xhr.statusText));
			// remove the latest added options in the files
			document.getElementById("files").options.pop();
		}
		xhr.send(null);
	}

});
