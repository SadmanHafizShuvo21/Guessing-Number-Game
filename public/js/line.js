// The number line: the surviving window and a pin for each guess.
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('en-US');

export function createLine() {
  let lo = 0;
  let hi = 1;
  const at = (n) => ((n - lo) / (hi - lo)) * 100;

  function narrow(l, r) {
    $('window').style.left = `${at(l)}%`;
    $('window').style.width = `${Math.max(0, at(r) - at(l))}%`;
    $('line').setAttribute('aria-label', `Number line from ${fmt(lo)} to ${fmt(hi)}. The secret is between ${fmt(l)} and ${fmt(r)}.`);
  }

  return {
    narrow,
    reset(l, r) {
      [lo, hi] = [l, r];
      $('endL').textContent = fmt(l);
      $('endR').textContent = fmt(r);
      $('pins').replaceChildren();
      $('line').classList.remove('won');
      narrow(l, r);
    },
    pin(n, type) {
      const pin = document.createElement('div');
      pin.className = `pin ${type}${at(n) > 80 ? ' flip' : ''}`;
      pin.style.left = `${at(n)}%`;
      const tag = document.createElement('span');
      const text = document.createElement('b');
      text.textContent = fmt(n);
      tag.append(text);
      pin.append(tag);
      $('pins').append(pin);
    },
  };
}
