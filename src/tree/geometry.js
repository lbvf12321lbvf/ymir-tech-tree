export const w = 190,
  h = 76,
  dx = 305,
  dy = 132,
  pad = 46;
// Arrange the selected subset in world coordinates before routing any arrows.
export function placeNodes({ near, branch, shown, by, target, nodes }) {
  let W, H;
  if (near) {
    const pre = target.pre.map((i) => by[i]),
      post = target.next
        .map((i) => by[i])
        .sort((a, b) => a.age - b.age || a.category - b.category || a.xy[1] - b.xy[1]);
    const split = post.length > 8;
    const cols = [...(pre.length ? [pre] : []), [target], ...(post.length ? [post] : [])];
    const height = Math.max(pre.length, 1, Math.ceil(post.length / (split ? 2 : 1)));
    W = (cols.length + (split ? 1 : 0)) * dx;
    H = height * 104 + (split ? 56 : 8);
    cols.forEach((col, j) =>
      col.forEach((t, r) => {
        const pair = split && col === post;
        t.x = (j + (pair ? r % 2 : 0)) * dx + pad;
        t.y = (H - h) / 2 + (r - (col.length - 1) / 2) * (pair ? 52 : 104);
      }),
    );
  } else if (branch) {
    const columns = [];
    for (const t of shown) {
      t.col = Math.max(0, ...t.pre.map((i) => by[i].col + 1));
      (columns[t.col] ??= []).push(t);
    }
    const rows = Math.max(...columns.map((c) => c.length));
    H = rows * dy;
    columns.forEach((col, j) => {
      col.sort((a, b) => a.age - b.age || a.category - b.category);
      col.forEach((t, r) => {
        t.x = j * dx + pad;
        t.y = Math.floor((rows - col.length) / 2 + r) * dy + (dy - h) / 2;
      });
    });
    W = columns.length * dx;
  } else {
    H = (1 + Math.max(...nodes.map((t) => t.xy[1]))) * dy;
    W = (1 + Math.max(...nodes.map((t) => t.xy[0]))) * dx;
    for (const t of nodes) {
      t.x = t.xy[0] * dx + pad;
      t.y = t.xy[1] * dy + (dy - h) / 2;
    }
  }
  return { W, H };
}
