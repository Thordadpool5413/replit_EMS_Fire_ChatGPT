/** Browser-only stress data. No agency record or browser storage is changed. */
export function enlargeEquipmentTopic(cases) {
  const root = document.querySelector('.agency-command-profile');
  const inventory = root.querySelector('[data-testid="profile-equipment-summary"]');
  inventory.querySelector('[data-testid="equipment-source-basis"]').open = true;
  for (const item of cases) {
    const row = inventory.querySelector(`[data-testid="equipment-line-${item.key}"]`);
    if (!row) throw Error(`Missing Equipment row: ${item.key}`);
    const value = row.querySelector('.aib-eq-value');
    value.textContent = item.value;
    value.classList.remove('is-missing');
    let sourceNote = row.querySelector('.aib-eq-src');
    if (!sourceNote) {
      sourceNote = document.createElement('p');
      sourceNote.className = 'aib-eq-src';
      row.querySelector('div').append(sourceNote);
    }
    sourceNote.textContent = 'Test-only layout sample: source record details are not verified and are not saved to this agency.';
    if (item.quantity) {
      // Some records omit hardware quantities entirely. Reuse the rendered
      // monitor quantity's markup to exercise those optional slots read-only.
      let quantity = row.querySelector('.aib-eq-qty');
      if (!quantity) {
        quantity = inventory.querySelector('.aib-eq-qty').cloneNode(true);
        row.append(quantity);
      }
      quantity.textContent = item.missingQuantity ? 'Qty not reported' : item.quantity;
      quantity.classList.toggle('is-missing', item.missingQuantity);
    }
  }
  const sources = inventory.querySelector('.aib-sources');
  let sourceList = sources.querySelector('ul');
  if (!sourceList) {
    sourceList = document.createElement('ul');
    sources.append(sourceList);
  }
  const sourceEntry = document.createElement('li');
  const sourceReviewNote = document.createElement('p');
  sourceReviewNote.className = 'aib-src-meta';
  sourceReviewNote.textContent = 'Test-only source-detail layout sample: no source was verified or added to the agency record.';
  sourceEntry.append(sourceReviewNote);
  sourceList.append(sourceEntry);
  const elements = [...root.querySelectorAll('#profile-topic-panel *, .acp-nav *')]
    .filter(e => !e.closest('svg, .profile-mobile-breadcrumb') && e.getBoundingClientRect().width > 1 && e.getBoundingClientRect().height > 1);
  const sizes = elements.map(e => parseFloat(getComputedStyle(e).fontSize));
  elements.forEach((e, i) => e.style.setProperty('font-size', `${sizes[i] * 1.35}px`, 'important'));
}

export function measureEquipmentTopic(cases) {
  const root = document.querySelector('.agency-command-profile');
  const inventory = root.querySelector('[data-testid="profile-equipment-summary"]');
  const failures = [], measurements = [];
  function check(element, label, container = inventory) {
    if (!element || !element.getClientRects().length) {
      failures.push(`${label}: missing`);
      return;
    }
    const rect = element.getBoundingClientRect(), bounds = container.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element);
    const textRects = [...range.getClientRects()];
    if (element.scrollWidth > element.clientWidth + 1 ||
        element.scrollHeight > element.clientHeight + 1 ||
        rect.left < bounds.left - 1 || rect.right > bounds.right + 1 ||
        textRects.some(r => r.left < rect.left - 1 || r.right > rect.right + 1 || r.bottom > rect.bottom + 1)) {
      failures.push(`${label}: clipped`);
    }
    measurements.push({ label, width: element.clientWidth, scroll: element.scrollWidth, height: rect.height });
  }
  for (const item of cases) {
    const row = inventory.querySelector(`[data-testid="equipment-line-${item.key}"]`);
    const value = row?.querySelector('.aib-eq-value');
    if (value?.textContent !== item.value) failures.push(`${item.key}: name changed`);
    check(value, `${item.key} name`);
    check(row?.querySelector('.aib-eq-label'), `${item.key} label`);
    if (item.quantity) {
      const quantity = row?.querySelector('.aib-eq-qty');
      if (quantity?.textContent !== (item.missingQuantity ? 'Qty not reported' : item.quantity) ||
          quantity?.classList.contains('is-missing') !== item.missingQuantity) failures.push(`${item.key}: quantity state changed`);
      check(quantity, `${item.key} quantity`);
      if (value && quantity) {
        const a = value.getBoundingClientRect(), b = quantity.getBoundingClientRect();
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) failures.push(`${item.key}: quantity overlaps name`);
        if (inventory.clientWidth <= 360 && b.top < a.bottom - 1) failures.push(`${item.key}: quantity squeezes narrow name column`);
      }
    }
  }
  check(inventory.querySelector('.aib-scope'), 'current-use caveat');
  check(inventory.querySelector('.aib-device-note'), 'featured device note');
  check(inventory.querySelector('.aib-sources > summary'), 'source disclosure');
  check(inventory.querySelector('.aib-sources .aib-src-meta'), 'source review caveat');
  for (const e of inventory.querySelectorAll('.aib-eq-src,.aib-src-meta,.aib-keyfacts dt,.aib-keyfacts dd')) check(e, e.className);
  const select = root.querySelector('.acp-nav-select');
  const nav = root.querySelector('.acp-nav');
  if (select.getBoundingClientRect().width > 0) {
    check(select, 'topic selector', nav);
    if (select.value !== 'equipment') failures.push('Equipment not selected');
    // Native select options have no DOM text boxes; measure the selected label
    // against the usable width after its padding/arrow reservation.
    const style = getComputedStyle(select), canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = style.font;
    if (ctx.measureText(select.selectedOptions[0].text).width >
        select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) failures.push('topic selector label clips');
  } else {
    for (const tab of nav.querySelectorAll('.acp-tab')) check(tab, tab.textContent.trim(), nav);
  }
  for (const [label, element] of [['page', document.documentElement], ['profile', root], ['inventory', inventory]]) {
    if (element.scrollWidth > element.clientWidth + 1) failures.push(`${label} overflows`);
  }
  const list = inventory.querySelector('.aib-eqlist:not(.aib-eqlist--feature)');
  return {
    failures,
    measurements,
    font: parseFloat(getComputedStyle(inventory.querySelector('.aib-eq-value')).fontSize),
    inventoryWidth: inventory.clientWidth,
    inventoryColumns: list ? getComputedStyle(list).gridTemplateColumns.split(' ').length : 0,
    sourceNoteCount: inventory.querySelectorAll('.aib-eq-src,.aib-src-meta').length,
  };
}
