#!/usr/bin/env python3
"""从基础工具目录生成可检索、可关联的搜索索引。"""

import argparse
import json
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from search_router.router import SearchRouter  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT / "data" / "tool-search-index-v1.json",
    )
    parser.add_argument(
        "--public-output",
        type=Path,
        default=ROOT / "prototype" / "public" / "data" / "tool-search-index-v1.json",
        help="网站实际加载的搜索索引",
    )
    args = parser.parse_args()

    router = SearchRouter()
    payload = router.export_index()
    content = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    outputs = [args.output]
    if args.public_output and args.public_output != args.output:
        outputs.append(args.public_output)
    for output in outputs:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(content, encoding="utf-8")
        print("generated {} tools -> {}".format(payload["count"], output))


if __name__ == "__main__":
    main()
