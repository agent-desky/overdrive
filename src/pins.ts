// The emblems share a 100 × 100 drawing area. Black cuts stay legible during cooldown.
const emblems = [
  '<path d="M7 75Q45 57 77 13Q63 43 40 60L59 52Q38 70 7 75M20 85Q64 68 90 23Q82 53 60 69L69 66Q51 81 20 85M24 50L50 23 43 37Z"/>',
  '<path d="M15 66L61 13 83 11 80 61 66 44 31 88 39 61ZM12 55L36 24 50 20ZM56 77L73 56 77 65Z"/><path fill="#10101b" stroke="none" d="M44 59L72 22 62 45 60 41Z"/>',
  '<path d="M20 55L51 13 84 13 54 41 80 39 22 91 40 54ZM13 40L30 19 39 18ZM63 71L86 50 80 65Z"/><path fill="#14111b" stroke="none" d="M37 46L60 24 50 42 57 39 41 58 47 45Z"/>',
  '<path d="M39 11L67 11 57 46 72 40 47 73 28 40 42 45ZM10 48L37 70 18 67ZM90 47L61 69 83 66ZM28 73L48 79 72 72 65 80 85 85 14 85 35 80Z"/>',
  '<path d="M15 22H43L63 47 32 77H9L40 48ZM51 22H72L92 48 61 77H41L70 48ZM12 32H27L33 41ZM6 62L29 54 20 62Z"/>',
]
export const pins = [
  ['j', 'Slash', '#00ebfb'],
  ['k', 'Launch', '#ff3588'],
  ['l', 'Volley', '#ffd52b'],
  ['i', 'Dive', '#b779ff'],
  [' ', 'Dash', '#ff5231'],
]
export function makePins() {
  const root = document.querySelector('#pins')!
  root.innerHTML = pins
    .map(
      ([key, label, color], i) => `
    <button class="pin" aria-label="${label}" style="--ink:${color}">
      <div class="badge">
        <svg viewBox="0 0 100 100"><g transform="translate(-2,4)" fill="black" stroke="black" stroke-width="6" stroke-linejoin="round">${emblems[i]}</g><g fill="white" stroke="#0a0911" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">${emblems[i]}</g></svg>
        <div class="timer"></div><b></b>
      </div>
      <kbd>${key === ' ' ? 'Space' : key}</kbd>
      <span>${label}</span>
    </button>`,
    )
    .join('')
  return Array.from(root.querySelectorAll<HTMLButtonElement>('.pin'))
}
