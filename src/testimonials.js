const carousel = document.querySelector('[data-carousel]');
if (carousel) {
  const slides = [...carousel.querySelectorAll('[data-slide]')];
  const positions = [...carousel.querySelectorAll('[data-position]')];
  const arrows = [...carousel.querySelectorAll('[data-step]')];
  const status = carousel.querySelector('[data-status]');
  let current = 0;

  function show(index, announce = true) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.toggleAttribute('inert', i !== current));
    positions.forEach((button, i) => {
      if (i === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    if (announce) status.textContent = slides[current].getAttribute('aria-label') + '. '
      + slides[current].querySelector('.testimonial-author').textContent.trim();
  }

  if (slides.length > 1) {
    show(0, false);
    carousel.classList.add('carousel-ready');
    carousel.querySelector('.testimonial-positions').hidden = false;
    for (const button of arrows) {
      button.hidden = false;
      button.addEventListener('click', () => show(current + Number(button.dataset.step)));
    }
    positions.forEach((button, index) => button.addEventListener('click', () => show(index)));
    carousel.addEventListener('keydown', event => {
      if (!(event.target instanceof HTMLButtonElement)) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    });
  }
}
