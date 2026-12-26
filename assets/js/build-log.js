const printLatest = document.getElementById('print-latest');
if (printLatest) {
  printLatest.hidden = false;
  printLatest.addEventListener('click', () => window.print());
}
