# B-Tree Insert Visualizer (Python + Flask)

An interactive step-by-step visualization of B-Tree insertions with **minimum degree t = 2**.

## The Exercise

Starting from this B-Tree:

```
                    [8 | 18 | 25]
                /       |       |       \
            [5]     [10|16]    [20]     [30]
           /   \    / | \     /   \    /   \
        [2,3] [7] [9][13,14,15][17] [19][23,24] [29][40]
```

Insert these values one at a time: **1, 27, 6, 26, 28, 12, 11, 10.5**

The visualizer shows every step: key comparisons, proactive node splits, median promotions, and final insertions.

---

## PyCharm Setup

### 1. Open the project
   - **File → Open** → select the `btree-visualizer` folder

### 2. Set up a Python interpreter
   - **File → Settings → Project → Python Interpreter**
   - Select or create a virtualenv with Python 3.11+

### 3. Install dependencies
   - Open the **Terminal** panel in PyCharm and run:
     ```
     pip install -r requirements.txt
     ```

### 4. Create a Run Configuration
   - **Run → Edit Configurations → + → Python**
   - **Script path:** point to `app.py`
   - **Working directory:** the project root
   - Click **OK**

### 5. Run
   - Hit the green ▶ button (or `Shift+F10`)
   - Open **http://127.0.0.1:5000** in your browser

---

## Quick Start (Terminal)

```bash
cd btree-visualizer
pip install -r requirements.txt
python app.py
```

Then visit http://127.0.0.1:5000

---

## Controls

| Action     | Button         | Keyboard      |
|------------|----------------|---------------|
| Next step  | **Next Step**  | `→` or `Space`|
| Prev step  | **Prev**       | `←`           |
| Auto play  | **Auto Play**  | `P`           |
| Reset      | **Reset**      | `R`           |

## Colour Legend

- 🟡 **Yellow** — Comparing keys to decide traversal direction
- 🔴 **Red** — Node is full and being split
- 🟣 **Purple** — Median key promoted to parent
- 🟢 **Green** — Key successfully inserted

---

## Project Structure

```
btree-visualizer/
├── app.py               ← Flask server (run this)
├── btree.py             ← B-Tree data structure & simulation logic
├── requirements.txt     ← Python dependencies
├── README.md
├── templates/
│   └── index.html       ← Jinja2 page template
└── static/
    ├── style.css        ← Stylesheet
    ├── renderer.js      ← Canvas tree renderer
    └── main.js          ← UI controller
```

## How It Works

1. **`btree.py`** implements the B-Tree in pure Python. `generate_all_steps()` runs all 8 insertions and records a snapshot of the tree at every micro-step (comparison, split, promote, insert).

2. **`app.py`** serves those snapshots as JSON via `/api/steps`.

3. The browser fetches the JSON once, then lets you step through the entire simulation with **Next / Prev / Auto Play**, rendering each snapshot on an HTML Canvas.
