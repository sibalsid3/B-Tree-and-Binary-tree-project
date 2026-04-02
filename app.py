"""
Flask application — serves the Tree Visualizer (BST vs B-Tree).

Run:
    python app.py

Then open http://127.0.0.1:5000 in your browser.
"""

from flask import Flask, render_template, jsonify, request
from btree import generate_all_steps
from bst import generate_bst_steps

app = Flask(__name__)

# Pre-compute default simulation steps at startup
DEFAULT_VALUES = [15.5, 27, 6, 26, 28, 12, 11, 10.5]
ALL_GROUPS = generate_all_steps(DEFAULT_VALUES)
BST_GROUPS = generate_bst_steps(DEFAULT_VALUES)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/steps", methods=["GET", "POST"])
def api_steps():
    """Return B-Tree simulation data. POST with {"values": [...]} for custom values."""
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        values = data.get("values", DEFAULT_VALUES)
        return jsonify(generate_all_steps(values))
    return jsonify(ALL_GROUPS)


@app.route("/api/bst-steps", methods=["GET", "POST"])
def api_bst_steps():
    """Return BST simulation data. POST with {"values": [...]} for custom values."""
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        values = data.get("values", DEFAULT_VALUES)
        return jsonify(generate_bst_steps(values))
    return jsonify(BST_GROUPS)


if __name__ == "__main__":
    print("=" * 56)
    print("  Tree Visualizer — Binary Tree vs B-Tree")
    print("  Open http://127.0.0.1:5000 in your browser")
    print("=" * 56)
    app.run(debug=True, port=5000)
