/**
 * B-Tree Canvas Renderer — draws the tree from JSON produced by Python.
 */

const COLORS = {
  bg: '#0a0e17',
  nodeBg: '#141b2d',
  nodeBorder: '#2a3a5c',
  keyText: '#e2e8f0',
  line: '#2a3a5c',
  compare: '#f59e0b',   compareBg: '#422006',
  split: '#ef4444',     splitBg: '#450a0a',
  insert: '#22c55e',    insertBg: '#052e16',
  promote: '#8b5cf6',   promoteBg: '#1e1040',
};

class BTreeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this._resize();
    window.addEventListener('resize', () => { this._resize(); this._lastTree && this.render(this._lastTree); });
  }

  _resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width * this.dpr;
    this.canvas.height = rect.height * this.dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  /** Render from a JSON tree node (Python's to_dict output). */
  render(treeDict) {
    this._lastTree = treeDict;
    this._resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!treeDict) return;

    const layout = this._layout(treeDict, 0);
    const treeWidth = layout.width;
    const treeHeight = (layout.maxDepth + 1) * 100 + 60;

    const scaleX = Math.min(1, (this.width - 40) / treeWidth);
    const scaleY = Math.min(1, (this.height - 40) / treeHeight);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (this.width - treeWidth * scale) / 2;
    const offsetY = 30;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    this._drawEdges(ctx, layout, 0, 0);
    this._drawNodes(ctx, layout, 0, 0);
    ctx.restore();
  }

  _layout(node, depth) {
    const keyW = 46;
    const nodeW = Math.max(node.keys.length * keyW, keyW);
    const nodeH = 44;
    const gap = 16;

    if (node.isLeaf || node.children.length === 0) {
      return { node, x: 0, y: depth * 100, w: nodeW, h: nodeH,
               width: nodeW + 20, maxDepth: depth, children: [] };
    }

    const childLayouts = node.children.map(c => this._layout(c, depth + 1));
    const totalChildW = childLayouts.reduce((s, c) => s + c.width, 0)
                        + (childLayouts.length - 1) * gap;
    const width = Math.max(totalChildW, nodeW + 20);

    let cx = (width - totalChildW) / 2;
    for (const cl of childLayouts) {
      cl.offsetX = cx;
      cx += cl.width + gap;
    }

    return {
      node, x: width / 2 - nodeW / 2, y: depth * 100,
      w: nodeW, h: nodeH, width,
      maxDepth: Math.max(...childLayouts.map(c => c.maxDepth)),
      children: childLayouts,
    };
  }

  _drawEdges(ctx, layout, px, py) {
    const parentCx = px + layout.x + layout.w / 2;
    const parentCy = py + layout.y + layout.h;

    for (const cl of layout.children) {
      const childPx = px + cl.offsetX;
      const childCx = childPx + cl.x + cl.w / 2;
      const childCy = py + cl.y;

      ctx.beginPath();
      ctx.moveTo(parentCx, parentCy + 2);
      const midY = (parentCy + childCy) / 2 + 10;
      ctx.bezierCurveTo(parentCx, midY, childCx, midY, childCx, childCy - 2);
      ctx.strokeStyle = cl.node.highlight ? (COLORS[cl.node.highlight] || COLORS.line) : COLORS.line;
      ctx.lineWidth = cl.node.highlight ? 2.5 : 1.5;
      ctx.stroke();

      this._drawEdges(ctx, cl, childPx, py);
    }
  }

  _drawNodes(ctx, layout, px, py) {
    const absX = px + layout.x;
    const absY = py + layout.y;
    this._drawNode(ctx, layout.node, absX, absY, layout.w, layout.h);

    for (const cl of layout.children) {
      this._drawNodes(ctx, cl, px + cl.offsetX, py);
    }
  }

  _drawNode(ctx, node, x, y, w, h) {
    const hl = node.highlight;
    const bg = hl ? (COLORS[hl + 'Bg'] || COLORS.nodeBg) : COLORS.nodeBg;
    const border = hl ? (COLORS[hl] || COLORS.nodeBorder) : COLORS.nodeBorder;
    const r = 8;

    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;

    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = bg; ctx.fill();

    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    ctx.strokeStyle = border; ctx.lineWidth = hl ? 2.5 : 1.5; ctx.stroke();

    if (hl) {
      ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, r + 2);
      ctx.strokeStyle = (COLORS[hl] || '#fff') + '40';
      ctx.lineWidth = 4; ctx.stroke();
    }

    // Keys
    const keyW = w / node.keys.length;
    ctx.font = '600 16px "JetBrains Mono", "Fira Code", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = hl ? (COLORS[hl] || COLORS.keyText) : COLORS.keyText;

    for (let i = 0; i < node.keys.length; i++) {
      ctx.fillText(String(node.keys[i]), x + keyW * i + keyW / 2, y + h / 2);
      if (i < node.keys.length - 1) {
        ctx.beginPath();
        ctx.moveTo(x + keyW * (i + 1), y + 8);
        ctx.lineTo(x + keyW * (i + 1), y + h - 8);
        ctx.strokeStyle = ((hl ? COLORS[hl] : COLORS.nodeBorder) || COLORS.nodeBorder) + '60';
        ctx.lineWidth = 1; ctx.stroke();
      }
    }
  }
}

window.BTreeRenderer = BTreeRenderer;
