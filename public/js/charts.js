// Offline Chart.js visualisations with the friendly LEAP mobile-app palette.
document.addEventListener('DOMContentLoaded', function () {
  var el = document.getElementById('chart-data');
  if (!el || typeof Chart === 'undefined') return;
  var data = JSON.parse(el.getAttribute('data-payload') || '{}');

  var palette = ['#12A594', '#3B82F6', '#7C6CF0', '#F5A623', '#22A06B', '#E10600'];

  var orgCtx = document.getElementById('orgChart');
  if (orgCtx) {
    new Chart(orgCtx, {
      type: 'bar',
      data: {
        labels: data.orgLabels || [],
        datasets: [{
          label: 'Placements',
          data: data.orgCounts || [],
          backgroundColor: (data.orgCounts || []).map(function (_, i) { return palette[i % palette.length]; }),
          borderRadius: 10,
          borderSkipped: false,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: 'rgba(120,120,130,0.12)' } },
          x: { grid: { display: false } },
        },
      },
    });
  }

  var weekCtx = document.getElementById('weekChart');
  if (weekCtx) {
    new Chart(weekCtx, {
      type: 'line',
      data: {
        labels: data.weekLabels || [],
        datasets: [{
          label: 'Daily Log Entries',
          data: data.weekCounts || [],
          borderColor: '#12A594',
          backgroundColor: 'rgba(18, 165, 148, 0.14)',
          pointBackgroundColor: '#E10600',
          pointRadius: 5,
          borderWidth: 3,
          tension: 0.35,
          fill: true,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: 'rgba(120,120,130,0.12)' } },
          x: { grid: { display: false } },
        },
      },
    });
  }
});
