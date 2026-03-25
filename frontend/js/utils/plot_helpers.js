// Plotly helper functions
export class PlotHelpers {
    static getLayout(title, xTitle, yTitle, isLogX = false, isLogY = false) {
        return {
            title: {
                text: title,
                font: { size: 14, color: '#e0e0ff' }
            },
            xaxis: {
                title: xTitle,
                type: isLogX ? 'log' : 'linear',
                gridcolor: '#3355aa',
                color: '#e0e0ff',
                zerolinecolor: '#3366ff'
            },
            yaxis: {
                title: yTitle,
                type: isLogY ? 'log' : 'linear',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' },
            hovermode: 'closest',
            margin: { t: 50, r: 50, b: 50, l: 70 }
        };
    }
    
    static getHeatmapLayout(title) {
        return {
            title: {
                text: title,
                font: { size: 14, color: '#e0e0ff' }
            },
            xaxis: {
                title: 'Temperature (K)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            yaxis: {
                title: 'Frequency (Hz)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' }
        };
    }
    
    static formatNumber(num, precision = 2) {
        if (num === undefined || num === null) return 'N/A';
        if (Math.abs(num) < 1e-12) return '0';
        if (Math.abs(num) < 1e-9) return `${(num * 1e12).toFixed(precision)} p`;
        if (Math.abs(num) < 1e-6) return `${(num * 1e9).toFixed(precision)} n`;
        if (Math.abs(num) < 1e-3) return `${(num * 1e6).toFixed(precision)} μ`;
        if (Math.abs(num) < 1) return `${(num * 1e3).toFixed(precision)} m`;
        if (Math.abs(num) < 1e3) return `${num.toFixed(precision)}`;
        if (Math.abs(num) < 1e6) return `${(num / 1e3).toFixed(precision)} k`;
        return `${(num / 1e6).toFixed(precision)} M`;
    }
    
    static addVerticalLine(plotId, x, color = '#ff3366', dash = 'dot') {
        Plotly.relayout(plotId, {
            shapes: [{
                type: 'line',
                x0: x,
                x1: x,
                y0: 0,
                y1: 1,
                yref: 'paper',
                line: { color: color, width: 2, dash: dash }
            }]
        });
    }
    
    static addHorizontalLine(plotId, y, color = '#ff3366', dash = 'dot') {
        Plotly.relayout(plotId, {
            shapes: [{
                type: 'line',
                x0: 0,
                x1: 1,
                xref: 'paper',
                y0: y,
                y1: y,
                line: { color: color, width: 2, dash: dash }
            }]
        });
    }
}