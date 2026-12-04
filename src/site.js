const eventItem = document.querySelector('.event-nav-item');
if (eventItem) {
  const menu = eventItem.querySelector('.event-menu');
  const toggle = menu.querySelector('summary');

  eventItem.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') menu.open = true;
  });
  eventItem.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !menu.contains(document.activeElement)) menu.open = false;
  });
  eventItem.addEventListener('focusout', event => {
    if (!eventItem.contains(event.relatedTarget)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu.open) return;
    if (menu.contains(document.activeElement)) toggle.focus();
    menu.open = false;
    event.preventDefault();
  });
}

const mobileMenu = document.querySelector('.mobile-nav');
if (mobileMenu) {
  mobileMenu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileMenu.open) return;
    mobileMenu.open = false;
    mobileMenu.querySelector('summary').focus();
    event.stopPropagation();
  });
}

const mapToggle = document.querySelector('[data-club-map]');
if (mapToggle) {
  const panel = document.getElementById(mapToggle.getAttribute('aria-controls'));
  mapToggle.hidden = false;
  mapToggle.addEventListener('click', () => {
    if (panel.firstElementChild) {
      panel.replaceChildren();
      mapToggle.setAttribute('aria-expanded', 'false');
      mapToggle.textContent = 'Load the map';
      return;
    }
    const map = document.createElement('iframe');
    map.title = 'My Ruck Club interactive map';
    map.referrerPolicy = 'no-referrer';
    map.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    map.src = mapToggle.dataset.clubMap;
    panel.append(map);
    mapToggle.setAttribute('aria-expanded', 'true');
    mapToggle.textContent = 'Hide the map';
  });
}
