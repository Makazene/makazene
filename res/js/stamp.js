// Stamp-style title: each letter gets a small random tilt and vertical jitter.
document.querySelectorAll('.stamp').forEach(el => {
  const text = el.textContent;
  el.textContent = '';

  [...text].forEach(char => {
    const span = document.createElement('span');
    span.textContent = char === ' ' ? ' ' : char;

    const n = 5;
    const rotation = (Math.random() * 2*n - n).toFixed(2); // -n° to +n°
    const yShift   = (Math.random() * 1 - 0.5).toFixed(2); // tiny vertical jitter

    span.style.display = 'inline-block';
    span.style.transform = `rotate(${rotation}deg) translateY(${yShift}px)`;

    el.appendChild(span);
  });
});
