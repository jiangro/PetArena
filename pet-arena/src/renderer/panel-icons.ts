/** 青岚面板使用固定的本地图标表，不为每个按钮发起图片请求。 */
const paths = {
  "swap": "M3 7h17l-5-5M21 17H4l5 5",
  "feed": "M3 12h18c-1 6-4 8-9 8s-8-2-9-8ZM8 22h8M7 9c-4-3 3-4 0-7M12 9c-4-3 3-4 0-7M17 9c-4-3 3-4 0-7",
  "bag": "M5 10a7 7 0 0 1 14 0v10H5ZM9 4a3 3 0 0 1 6 0M5 12H2v7h3m14-7h3v7h-3M8 20v-7h8v7M9 9h6",
  "heart": "M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z",
  "atk": "m5 19 13-16 4-1-1 5L5 19ZM3 12l9 9m-5-4-5 5",
  "def": "M12 2 3 6v5c0 5 5 9 9 11 4-2 9-6 9-11V6ZM12 6v11",
  "spd": "M3 22 18 7M6 18l1-7 8-8c4-3 9 2 6 6l-4 4-5 1 2 2-2 2Z",
  "star": "M12 1l2.7 8L23 12l-8.3 3-2.7 8-2.7-8L1 12l8.3-3Z",
  "journey": "M2 19 10 5l4 7 3-5 6 12H2ZM6 12l3 1 2-2 3 2M10 5V2h5l-1 1.7L15 5h-5",
  "arena": "M3 2l5 1 12 14-3 3L3 7ZM14 20l6-6M19 19l3 3M13.5 8l4-5 4-1-1 5-4.5 4M10 15l-6 6M4 15l5 5M2 22l3-3",
  "right": "M9 5l7 7-7 7"
};

/** 仅允许静态图形名称，按钮文字单独提供给辅助技术。 */
export function symbolFor(name:keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
}
