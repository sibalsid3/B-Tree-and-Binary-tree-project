/**
 * Binary Search Tree Canvas Renderer — draws the BST from JSON produced by Python.
 * Uses in-order traversal for x-layout so BST property is visually clear.
 */

class BSTRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this._resize();
    window.addEventListener('resize', () => {
      this._resize();
      if (this._lastTree) this.render(this._lastTree);
    });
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

  /** Render from a JSON BST node (Python's to_dict output). */
  render(treeDict) {
    this._lastTree = treeDict;
    this._resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!treeDict) return;

    // Layout via in-order traversal
    const nodeR = 20;
    const xSpacing = 44;
    const ySpacing = 60;
    let xPos = 0;
    let maxDepth = 0;

    function layout(node, depth) {
      if (!node) return;
      layout(node.left, depth + 1);
      node._lx = xPos * xSpacing;
      node._ly = depth * ySpacing;
      if (depth > maxDepth) maxDepth = depth;
      xPos++;
      layout(node.right, depth + 1);
    }
    layout(treeDict, 0);

    if (xPos === 0) return;

    const treeW = (xPos - 1) * xSpacing + nodeR * 2;
    const treeH = maxDepth * ySpacing + nodeR * 2;
    const scaleX = Math.min(1, (this.width - 60) / treeW);
    const scaleY = Math.min(1, (this.height - 60) / treeH);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (this.width - treeW * scale) / 2;
    const offsetY = 30;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    this._drawEdges(ctx, treeDict, nodeR);
    this._drawAllNodes(ctx, treeDict, nodeR);

    ctx.restore();
  }

  _drawEdges(ctx, node, r) {
    if (!node) return;
    const cx = node._lx + r;
    const cy = node._ly + r;

    for (const child of [node.left, node.right]) {
      if (!child) continue;
      const ccx = child._lx + r;
      const ccy = child._ly + r;

      ctx.beginPath();
      ctx.moveTo(cx, cy + r);
      const midY = (cy + r + ccy - r) / 2;
      ctx.bezierCurveTo(cx, midY + 8, ccx, midY - 8, ccx, ccy - r);
      ctx.strokeStyle = child.highlight
        ? (COLORS[child.highlight] || COLORS.line)
        : COLORS.line;
      ctx.lineWidth = child.highlight ? 2.5 : 1.2;
      ctx.stroke();
    }
    this._drawEdges(ctx, node.left, r);
    this._drawEdges(ctx, node.right, r);
  }

  _drawAllNodes(ctx, node, r) {
    if (!node) return;
    this._drawNode(ctx, node, r);
    this._drawAllNodes(ctx, node.left, r);
    this._drawAllNodes(ctx, node.right, r);
  }

  _drawNode(ctx, node, r) {
    const cx = node._lx + r;
    const cy = node._ly + r;
    const hl = node.highlight;
    const bg = hl ? (COLORS[hl + 'Bg'] || COLORS.nodeBg) : COLORS.nodeBg;
    const border = hl ? (COLORS[hl] || COLORS.nodeBorder) : COLORS.nodeBorder;

    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = border;
    ctx.lineWidth = hl ? 2.5 : 1.5;
    ctx.stroke();

    // Glow ring on highlight
    if (hl) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = (COLORS[hl] || '#fff') + '40';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Key text
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hl ? (COLORS[hl] || COLORS.keyText) : COLORS.keyText;
    ctx.fillText(String(node.key), cx, cy);
  }
}

window.BSTRenderer = BSTRenderer;
