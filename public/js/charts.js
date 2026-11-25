// Offline Chart.js visualisations for the Management Dashboard (CSP-safe external script).
document.addEventListener('DOMContentLoaded', function () {
  var el = document.getElementById('chart-data');
  if (!el || typeof Chart === 'undefined') return;
  var data = JSON.parse(el.getAttribute('data-payload') || '{}');

  var orgCtx = document.getElementById('orgChart');
  if (orgCtx) {
    new Chart(orgCtx, {
      type: 'bar',
      data: {
        labels: data.orgLabels || [],
        datasets: [{
          label: 'Placements',
          data: data.orgCounts || [],
          backgroundColor: '#0B0B0C',
          borderColor: '#0B0B0C',
          borderWidth: 1,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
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
          borderColor: '#E10600',
          backgroundColor: 'rgba(225, 6, 0, 0.08)',
          borderWidth: 2,
          tension: 0.2,
          fill: true,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
  }
});
