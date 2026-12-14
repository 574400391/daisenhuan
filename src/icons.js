let paths = {
  map: 'M5 7l11-3 4 10-12 6-3-13M5 7l15 7M7 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0M22 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0M10 20a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  pause: 'M8 5v14M16 5v14',
  settings:
    'M9 3l.7-1h4.6l.7 2 2 .9 2-.5 2.4 4-1.5 1.8v3.6l1.5 1.8-2.4 4-2-.5-2 .9-.7 2H9.7L9 20l-2-.9-2 .5-2.4-4 1.5-1.8v-3.6L2.6 8.4l2.4-4 2 .5 2-.9Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  tech: 'M8 3h8M10 3v6L3.7 19A1.3 1.3 0 0 0 5 21h14a1.3 1.3 0 0 0 1.3-2L14 9V3M7 14h10M10 17.5h.1',
  stats: 'M4 19V12h3v7zM11 19V5h3v14zM18 19V9h3v10z',
  focus:
    'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M6 18L18 6',
  flag: 'M5 21V4l6-1 4 2 6-1v10l-6 1-4-2-6 1',
  arrow: 'M9 6l6 6-6 6',
  check: 'm5 12 4 4L19 6',
  star: 'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  planet:
    'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M5 11Q-2 17 2 18Q8 20 21 10Q25 5 18 6',
  mouse: 'M5 10a7 7 0 1 1 14 0v5a7 7 0 1 1-14 0ZM12 7v4',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4.2 2.8Q12 12.3 12 14M12 17h.01',
  remove: 'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v6m4-6v6',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  sound: 'M3 10h4l5-5v14l-5-5H3ZM16 9q3 3 0 6M19 6q6 6 0 12',
}
export const icon = (id) =>
  '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (id === 'pause' ? 4 : 1.8) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[id] +
  '"/></svg>'
export function resource(id) {
  let inner = ''
  if (id === 'power')
    inner =
      '<path fill="#ffcc45" d="M17 1 4 17h9l-2 12 15-18H16l4-10Z"/><path fill="#ffeb98" d="M17 1 4 17l11-5Z"/>'
  else if (id === 'fuel')
    inner =
      '<path fill="#a57aff" d="M15 1Q-8 28 15 29Q38 28 15 1"/><path fill="#6949cd" d="M15 1Q38 28 15 29Z"/><path stroke="#f4e2ff" stroke-width="3" stroke-linecap="round" d="M11 14l-2 5"/>'
  else if (id === 'alloy')
    inner =
      '<path fill="#d3e7f7" d="M2 14 16 5l10 2 3 9-15 10-12-3Z"/><path fill="#627994" d="M14 17 26 7l3 9-15 10Z"/><path fill="#93aec5" d="M2 14l12 3v9L2 23Z"/><path fill="#fff" d="M2 14l12 1L26 7 14 18Z"/>'
  else if (id === 'chip')
    inner =
      '<path fill="#42f1de" d="M15 1 28 8v14l-13 7L2 22V8Z"/><path fill="#09aab7" d="M15 15 28 8v14l-13 7Z"/><path fill="#207397" d="M15 15 2 8v14l13 7Z"/><path fill="#c7fff5" d="m7 8 8-4 8 4-8 5Z"/>'
  else {
    let colors =
      id === 'iron'
        ? ['#28a8ee', '#89eaff', '#1763ba', '#48caff']
        : ['#ff8936', '#ffcf76', '#c94b1b', '#ffa739']
    inner = [
      'M2 19 6 8l9-6 8 5 5 15-13 6Z',
      'M6 8l9-6 8 5-9 6Z',
      'M14 13l9-6 5 15-13 6Z',
      'M2 19l4-11 8 5-5 9Z',
      'M15 28l7-12 6 6Z',
    ]
      .map((d, i) => '<path fill="' + colors[i % 4] + '" d="' + d + '"/>')
      .join('')
  }
  return '<svg class="resicon" viewBox="0 0 30 30">' + inner + '</svg>'
}
