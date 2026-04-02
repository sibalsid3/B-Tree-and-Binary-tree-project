"""
B-Tree data structure with step-by-step insertion simulation.
Minimum degree t = 2: each node holds 1–3 keys, 2–4 children.
Tracks disk reads: each node accessed from disk = 1 read.
"""

import copy
import json

_next_id = 0


def _new_id():
    global _next_id
    _next_id += 1
    return _next_id


class BTreeNode:
    def __init__(self, is_leaf: bool = True):
        self.keys: list = []
        self.children: list["BTreeNode"] = []
        self.is_leaf: bool = is_leaf
        self.id: int = _new_id()
        self.highlight: str | None = None  # 'compare' | 'split' | 'insert' | 'promote'

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "keys": self.keys,
            "highlight": self.highlight,
            "isLeaf": self.is_leaf,
            "children": [c.to_dict() for c in self.children],
        }


class BTree:
    def __init__(self, t: int = 2):
        self.t = t
        self.root = BTreeNode(is_leaf=True)
        self._disk_reads = 0

    # ── Serialisation ──────────────────────────────────────────────

    def to_dict(self) -> dict:
        return self.root.to_dict()

    # ── Deep clone ─────────────────────────────────────────────────

    def clone(self) -> "BTree":
        tree = BTree(self.t)
        tree.root = copy.deepcopy(self.root)
        return tree

    # ── Helpers ────────────────────────────────────────────────────

    def _clear_highlights(self, node: BTreeNode | None = None):
        if node is None:
            node = self.root
        node.highlight = None
        for c in node.children:
            self._clear_highlights(c)

    def _snap(self, steps: list, desc: str, detail: str = ""):
        steps.append({
            "tree": self.clone().to_dict(),
            "description": desc,
            "detail": detail,
            "diskReads": self._disk_reads,
        })

    # ── Proactive split ────────────────────────────────────────────

    def _split_child(self, parent: BTreeNode, i: int, steps: list, insert_key):
        t = self.t
        full_child = parent.children[i]
        median_key = full_child.keys[t - 1]

        # Partition: left keeps [0..t-2], right gets [t..2t-2], median promoted
        right_keys = full_child.keys[t:]
        left_keys = full_child.keys[: t - 1]

        new_node = BTreeNode(is_leaf=full_child.is_leaf)
        new_node.keys = right_keys

        if not full_child.is_leaf:
            new_node.children = full_child.children[t:]
            full_child.children = full_child.children[:t]

        full_child.keys = left_keys

        parent.keys.insert(i, median_key)
        parent.children.insert(i + 1, new_node)

        full_child.highlight = "split"
        new_node.highlight = "split"
        parent.highlight = "promote"

        self._snap(
            steps,
            f"Split → median {median_key} promoted",
            f"Median key {median_key} promoted to parent. "
            f"Left: [{', '.join(str(k) for k in full_child.keys)}], "
            f"Right: [{', '.join(str(k) for k in new_node.keys)}].",
        )
        self._clear_highlights()

    # ── Insert into non-full node (recursive) ─────────────────────

    def _insert_non_full(self, node: BTreeNode, key, steps: list,
                         _children_in_memory: bool = False):
        if node.is_leaf:
            # Find position with comparisons
            i = 0
            while i < len(node.keys) and key > node.keys[i]:
                node.highlight = "compare"
                self._snap(
                    steps,
                    f"Compare {key} > {node.keys[i]}",
                    f"At leaf [{', '.join(str(k) for k in node.keys)}]: "
                    f"{key} > {node.keys[i]}? Yes — move right.",
                )
                self._clear_highlights()
                i += 1

            if i < len(node.keys):
                node.highlight = "compare"
                self._snap(
                    steps,
                    f"Compare {key} ≤ {node.keys[i]}",
                    f"At leaf [{', '.join(str(k) for k in node.keys)}]: "
                    f"{key} ≤ {node.keys[i]}? Yes — insert at position {i}.",
                )
                self._clear_highlights()

            node.keys.insert(i, key)
            node.highlight = "insert"
            self._snap(
                steps,
                f"Insert {key} into leaf → [{', '.join(str(k) for k in node.keys)}]",
                f"Key {key} placed at position {i}. "
                f"Leaf is now [{', '.join(str(k) for k in node.keys)}].",
            )
            self._clear_highlights()

        else:
            # Internal node — find child to descend into
            i = 0
            while i < len(node.keys) and key > node.keys[i]:
                node.highlight = "compare"
                self._snap(
                    steps,
                    f"Compare {key} > {node.keys[i]}",
                    f"At node [{', '.join(str(k) for k in node.keys)}]: "
                    f"{key} > {node.keys[i]}? Yes — check next key.",
                )
                self._clear_highlights()
                i += 1

            if i < len(node.keys):
                node.highlight = "compare"
                self._snap(
                    steps,
                    f"Compare {key} ≤ {node.keys[i]}",
                    f"At node [{', '.join(str(k) for k in node.keys)}]: "
                    f"{key} ≤ {node.keys[i]}. Descend to child {i}.",
                )
                self._clear_highlights()
            else:
                node.highlight = "compare"
                self._snap(
                    steps,
                    f"{key} > all keys in [{', '.join(str(k) for k in node.keys)}]",
                    f"Key {key} is greater than all keys. Descend to rightmost child {i}.",
                )
                self._clear_highlights()

            # Proactive split if child is full
            if len(node.children[i].keys) == 2 * self.t - 1:
                node.children[i].highlight = "split"
                self._snap(
                    steps,
                    f"Child [{', '.join(str(k) for k in node.children[i].keys)}] is full",
                    "Before descending, we proactively split this full child.",
                )
                self._split_child(node, i, steps, key)
                if key > node.keys[i]:
                    i += 1

            if not _children_in_memory:
                self._disk_reads += 1  # reading child node from disk
            self._insert_non_full(node.children[i], key, steps)

    # ── Public insertion with step recording ──────────────────────

    def insert_steps(self, key) -> list[dict]:
        """Generate step-by-step frames for inserting a key."""
        steps: list[dict] = []
        self._disk_reads = 0

        self._clear_highlights()
        self._snap(steps, f"Insert {key}: Starting",
                   f"We want to insert key {key}. We begin at the root.")

        # Reading root node from disk
        self._disk_reads = 1

        # Proactive root split
        _had_root_split = False
        if len(self.root.keys) == 2 * self.t - 1:
            _had_root_split = True
            self.root.highlight = "split"
            self._snap(
                steps,
                f"Root is full ({', '.join(str(k) for k in self.root.keys)})",
                f"The root has {2 * self.t - 1} keys — it's full. "
                "We must split it proactively before descending.",
            )
            old_root = self.root
            new_root = BTreeNode(is_leaf=False)
            new_root.children.append(old_root)
            self.root = new_root
            self._split_child(new_root, 0, steps, key)

        # After root split the new root's children are already in memory
        # (they came from splitting the root we just read) — no extra read.
        self._insert_non_full(self.root, key, steps,
                              _children_in_memory=_had_root_split)

        self._clear_highlights()
        self._snap(steps, f"Insert {key}: Done — DISKREADS = {self._disk_reads}",
                   f"DISKREADS = {self._disk_reads}")

        return steps


# ── Build the initial tree from the exercise diagram ─────────────

def build_initial_tree() -> BTree:
    tree = BTree(t=2)

    root = BTreeNode(is_leaf=False)
    root.keys = [8, 18, 25]

    n5 = BTreeNode(is_leaf=False);        n5.keys = [5]
    n10_16 = BTreeNode(is_leaf=False);    n10_16.keys = [10, 16]
    n20 = BTreeNode(is_leaf=False);       n20.keys = [20]
    n30 = BTreeNode(is_leaf=False);       n30.keys = [30]

    l2_3 = BTreeNode();    l2_3.keys = [2, 3]
    l7 = BTreeNode();      l7.keys = [7]
    n5.children = [l2_3, l7]

    l9 = BTreeNode();           l9.keys = [9]
    l13_14_15 = BTreeNode();    l13_14_15.keys = [13, 14, 15]
    l17 = BTreeNode();          l17.keys = [17]
    n10_16.children = [l9, l13_14_15, l17]

    l19 = BTreeNode();       l19.keys = [19]
    l23_24 = BTreeNode();    l23_24.keys = [23, 24]
    n20.children = [l19, l23_24]

    l29 = BTreeNode();    l29.keys = [29]
    l40 = BTreeNode();    l40.keys = [40]
    n30.children = [l29, l40]

    root.children = [n5, n10_16, n20, n30]
    tree.root = root
    return tree


# ── Pre-generate all steps for the full exercise ─────────────────

def generate_all_steps(values_to_insert=None) -> list[dict]:
    """
    Returns a list of *insertion groups*, each containing:
      { "key": <value>, "steps": [ {tree, description, detail, diskReads}, ... ] }
    """
    if values_to_insert is None:
        values_to_insert = [1, 27, 6, 26, 28, 12, 11, 10.5]
    tree = build_initial_tree()

    # First group: the initial tree
    groups = [{
        "key": None,
        "steps": [{
            "tree": tree.clone().to_dict(),
            "description": "Initial B-Tree",
            "detail": "This is the starting tree from the exercise. "
                      "Values to insert: " + ", ".join(str(v) for v in values_to_insert),
            "diskReads": 0,
        }],
    }]

    for val in values_to_insert:
        steps = tree.insert_steps(val)
        groups.append({"key": val, "steps": steps})

    return groups
