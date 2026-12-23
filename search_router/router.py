"""无外部模型依赖的教师工具搜索路由 MVP。"""

from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

from .taxonomy import (
    AMBIGUOUS_RULES,
    CATEGORY_ROLES,
    GAP_RULES,
    SAFETY_RULES,
    STRONG_RELATIONS,
    SYNONYM_GROUPS,
    TOOL_ALIASES,
    WORKFLOWS,
)


SUFFIXES = (
    "生成器", "设计器", "分析器", "整理器", "判断器", "规划器", "检查器",
    "解读器", "评测器", "应对器", "助手", "方案", "报告", "机",
)
STOP_CHARS = set("我你他她它的了呢呀啊吗吧请给帮把将这个那个一下想要需要可以能让做弄份个和与及并再然后最后里上用")
WORKFLOW_MARKERS = ("再", "然后", "最后", "接着", "之后", "并且", "还要", "从", "到")


def normalize(text: str) -> str:
    text = text.lower()
    replacements = {
        "powerpoint": "ppt",
        "幻灯片": "ppt",
        "演示文稿": "ppt",
        "word文档": "word",
        "考卷": "试卷",
        "卷子": "试卷",
        "后进生": "学困生",
        "摸底": "测评",
        "家长群": "家长",
        "小视频": "微课",
        "不撞了": "不冲突",
        "别撞了": "不冲突",
        "撞课": "排课冲突",
        "课表帮我解读": "课标帮我解读",
        "核心素洋": "核心素养",
        "jiàoàn": "教案",
        "jiaoan": "教案",
        "activity": "活动",
        "design": "设计",
        "小策题": "小测题",
        "布制": "布置",
        "variant": "变式",
        "answer sheet": "答题卡",
        "step by step": "分步",
        "做題": "做题",
        "卷字": "卷子",
        "诊段": "诊断",
        "家长hui": "家长会",
        "说客稿": "说课稿",
        "光合作业": "光合作用",
        "试听棵": "试听课",
        "提份": "提分",
        "消ke": "消课",
        "课常巡检": "课堂巡检",
        "biao": "表",
    }
    for source, target in replacements.items():
        text = text.replace(source, target)
    return re.sub(r"[\s，。！？、：；（）()【】《》“”\"'·~～—\-_/,.!?;:]+", "", text)


def core_title(title: str) -> str:
    value = title
    for suffix in SUFFIXES:
        if value.endswith(suffix):
            value = value[: -len(suffix)]
            break
    return value


def ngrams(text: str, sizes: Sequence[int] = (2, 3)) -> Set[str]:
    chars = [char for char in normalize(text) if char not in STOP_CHARS]
    values: Set[str] = set()
    for size in sizes:
        for index in range(len(chars) - size + 1):
            values.add("".join(chars[index:index + size]))
    return values


def contains_any(text: str, terms: Iterable[str]) -> bool:
    normalized = normalize(text)
    return any(normalize(term) in normalized for term in terms)


@dataclass
class ScoredTool:
    tool: Dict[str, Any]
    score: float
    reasons: List[str]
    matched_concepts: List[str]


class SearchRouter:
    """把自然语言需求路由到多个工具、关联工具和工作流。"""

    def __init__(self, catalog_path: Optional[Path] = None) -> None:
        root = Path(__file__).resolve().parents[1]
        self.catalog_path = catalog_path or root / "data" / "tool-catalog-v1.json"
        with self.catalog_path.open(encoding="utf-8") as file:
            catalog = json.load(file)
        self.tools: List[Dict[str, Any]] = catalog["tools"]
        self.tool_by_id = {tool["id"]: tool for tool in self.tools}
        self.intelligence_path = root / "data" / "search-intelligence-v1.json"
        self.generated_profiles: Dict[str, Dict[str, Any]] = {}
        if self.intelligence_path.exists():
            with self.intelligence_path.open(encoding="utf-8") as file:
                intelligence = json.load(file)
            self.generated_profiles = {
                profile["id"]: profile
                for profile in intelligence.get("profiles", [])
                if profile.get("id") in self.tool_by_id
            }
        self.concept_terms = {
            concept: [concept, *terms]
            for concept, terms in SYNONYM_GROUPS.items()
        }
        for profile in self.generated_profiles.values():
            for concept in profile.get("concepts", []):
                self.concept_terms.setdefault(concept, [concept])
        self.search_index = self._build_index()
        self.relation_graph, self.next_graph = self._build_relations()

    def _build_index(self) -> Dict[str, Dict[str, Any]]:
        index: Dict[str, Dict[str, Any]] = {}
        for tool in self.tools:
            profile = self.generated_profiles.get(tool["id"], {})
            aliases = list(dict.fromkeys([
                core_title(tool["title"]),
                *TOOL_ALIASES.get(tool["id"], []),
                *profile.get("aliases", []),
            ]))
            intent_phrases = list(dict.fromkeys(profile.get("intentPhrases", [])))
            document = "".join([
                tool["title"],
                tool["category"],
                tool["userNeed"],
                tool["output"],
                *aliases,
                *intent_phrases,
                *profile.get("searchExamples", []),
            ])
            concepts = []
            for concept, terms in self.concept_terms.items():
                if contains_any(document, terms):
                    concepts.append(concept)
            index[tool["id"]] = {
                "aliases": [alias for alias in aliases if alias],
                "intentPhrases": intent_phrases,
                "searchExamples": profile.get("searchExamples", []),
                "concepts": list(dict.fromkeys([
                    *profile.get("concepts", []),
                    *concepts,
                ])),
                "ngrams": ngrams(document),
                "roles": CATEGORY_ROLES.get(tool["category"], ["教师"]),
            }
        return index

    def _build_relations(self) -> Tuple[Dict[str, Set[str]], Dict[str, List[str]]]:
        relations = {tool["id"]: set() for tool in self.tools}
        next_graph = {tool["id"]: [] for tool in self.tools}
        for _, tool_ids in WORKFLOWS:
            for index, tool_id in enumerate(tool_ids):
                for other_id in tool_ids:
                    if other_id != tool_id:
                        relations[tool_id].add(other_id)
                if index + 1 < len(tool_ids):
                    next_id = tool_ids[index + 1]
                    if next_id not in next_graph[tool_id]:
                        next_graph[tool_id].append(next_id)

        # 没被人工工作流覆盖的工具，也至少与同一教师场景中的邻近任务关联。
        category_tools: Dict[str, List[str]] = {}
        for tool in self.tools:
            category_tools.setdefault(tool["category"], []).append(tool["id"])
        for tool_ids in category_tools.values():
            for index, tool_id in enumerate(tool_ids):
                neighbors = tool_ids[max(0, index - 2):index]
                neighbors += tool_ids[index + 1:index + 3]
                relations[tool_id].update(neighbors)

        # GLM-5.2 扩展的关系必须引用真实工具 ID；生成脚本已做结构校验。
        # “相关工具”按双向关系使用，“常见下一步”保持方向性。
        for tool_id, profile in self.generated_profiles.items():
            for related_id in profile.get("relatedToolIds", []):
                if related_id not in self.tool_by_id or related_id == tool_id:
                    continue
                relations[tool_id].add(related_id)
                relations[related_id].add(tool_id)
            for next_id in profile.get("nextToolIds", []):
                if next_id not in self.tool_by_id or next_id == tool_id:
                    continue
                if next_id not in next_graph[tool_id]:
                    next_graph[tool_id].append(next_id)
        return relations, next_graph

    def export_index(self) -> Dict[str, Any]:
        enriched = []
        for tool in self.tools:
            metadata = self.search_index[tool["id"]]
            enriched.append({
                **tool,
                "aliases": metadata["aliases"],
                "intentPhrases": metadata["intentPhrases"],
                "searchExamples": metadata["searchExamples"],
                "concepts": metadata["concepts"],
                "roles": metadata["roles"],
                "relatedTools": sorted(self.relation_graph[tool["id"]]),
                "nextTools": self.next_graph[tool["id"]],
            })
        return {
            "version": "2.0",
            "source": self.catalog_path.name,
            "searchIntelligence": self.intelligence_path.name if self.generated_profiles else None,
            "count": len(enriched),
            "tools": enriched,
        }

    def _query_concepts(self, query: str) -> Dict[str, List[str]]:
        matches: Dict[str, List[str]] = {}
        for concept, terms in self.concept_terms.items():
            hit_terms = [term for term in terms if contains_any(query, [term])]
            if hit_terms:
                matches[concept] = hit_terms
        return matches

    def _score_tools(self, query: str) -> List[ScoredTool]:
        normalized_query = normalize(query)
        query_grams = ngrams(query)
        query_concepts = self._query_concepts(query)
        scored: List[ScoredTool] = []

        for tool in self.tools:
            metadata = self.search_index[tool["id"]]
            score = 0.0
            reasons: List[str] = []
            matched_concepts = sorted(set(query_concepts) & set(metadata["concepts"]))

            for alias in metadata["aliases"]:
                normalized_alias = normalize(alias)
                if len(normalized_alias) >= 2 and normalized_alias in normalized_query:
                    boost = 18.0 + min(len(normalized_alias), 10)
                    score += boost
                    reasons.append("直接匹配“{}”".format(alias))

            title_core = normalize(core_title(tool["title"]))
            if title_core and title_core in normalized_query:
                score += 28.0
                reasons.append("明确提到工具任务")

            if matched_concepts:
                score += 12.0 * len(matched_concepts)
                reasons.append("匹配{}".format("、".join(matched_concepts[:3])))

            overlap = query_grams & metadata["ngrams"]
            if overlap:
                lexical_score = min(16.0, len(overlap) * 1.6)
                score += lexical_score
                if not reasons:
                    reasons.append("表达与需求描述相近")

            # 范围信号用于区分个人、全班、机构三个对象。
            if contains_any(query, ["全班", "大家", "班级", "共同", "共性"]):
                if tool["id"] in {"E10", "H06", "M07", "M08"}:
                    score += 14.0
                if tool["id"] == "S06":
                    score -= 8.0
            if contains_any(query, ["这个学生", "这个孩子", "个人", "他", "她"]):
                if tool["id"] in {"S06", "H03", "G01", "G02", "G03", "G04", "G05", "G06", "G07", "G08"}:
                    score += 8.0
            if contains_any(query, ["机构", "校区", "老师们", "所有老师", "招生渠道"]):
                if tool["category"] in {"机构与教务运营", "教培招生与学员服务"}:
                    score += 8.0
            if contains_any(query, ["家长"]) and contains_any(query, ["通知", "停课", "放假"]):
                if tool["id"] == "F01":
                    score += 24.0
                    reasons.append("匹配给家长发送通知")
            if contains_any(query, ["家长"]) and contains_any(query, ["一对一", "怎么说", "怎么聊"]):
                if tool["id"] == "F02":
                    score += 22.0
                    reasons.append("匹配一对一家长沟通")
            if contains_any(query, ["退步", "成绩下降", "没考好"]) and tool["id"] == "F03":
                score += 18.0
                reasons.append("匹配成绩变化沟通")
            if contains_any(query, ["试卷"]) and contains_any(query, ["批完", "批改", "批卷"]):
                if tool["id"] == "E09":
                    score += 26.0
                    reasons.append("匹配试卷批改")
            if contains_any(query, ["讲评"]) and contains_any(query, ["ppt", "课件", "幻灯片"]):
                if tool["id"] == "D03":
                    score += 30.0
                    reasons.append("匹配试卷讲评课件")
            if (
                tool["id"] == "G02"
                and "作业" in matched_concepts
                and not contains_any(query, ["习惯", "拖延", "专注", "按时"])
            ):
                score -= 12.0

            if score > 0:
                scored.append(ScoredTool(tool, score, reasons[:3], matched_concepts))

        scored.sort(key=lambda item: (-item.score, item.tool["id"]))
        return scored

    def _special_mode(self, query: str) -> Optional[Dict[str, Any]]:
        for rule in SAFETY_RULES:
            if contains_any(query, rule["terms"]):
                return {
                    "mode": "safety",
                    "message": rule["message"],
                    "relatedIds": rule["related"],
                }
        for rule in GAP_RULES:
            if contains_any(query, rule["terms"]):
                return {
                    "mode": "gap",
                    "message": rule["message"],
                    "relatedIds": rule["related"],
                }
        normalized_query = normalize(query)
        if len(normalized_query) <= 10 and (
            contains_any(query, ["弄漂亮", "看看这份表", "做一个报告", "做个报告"])
        ):
            return {
                "mode": "clarify",
                "message": "需要先知道你正在处理的具体内容。",
                "question": "你想处理的是 PPT、Word、试卷、成绩表，还是其他材料？",
                "options": [],
                "relatedIds": [],
            }
        for rule in AMBIGUOUS_RULES:
            if contains_any(query, rule["terms"]):
                return {
                    "mode": "clarify",
                    "message": "这个表达可能对应多个教师任务。",
                    "question": rule["question"],
                    "options": rule["options"],
                    "relatedIds": [
                        tool_id
                        for option in rule["options"]
                        for tool_id in option["toolIds"]
                    ],
                }
        return None

    def _result_item(
        self,
        tool_id: str,
        score: float,
        reasons: Sequence[str],
        relation: Optional[str] = None,
    ) -> Dict[str, Any]:
        tool = self.tool_by_id[tool_id]
        reason_list = list(reasons)
        if relation and not reason_list:
            reason_list.append(relation)
        return {
            "id": tool_id,
            "title": tool["title"],
            "category": tool["category"],
            "userNeed": tool["userNeed"],
            "output": tool["output"],
            "score": round(score, 2),
            "reasons": reason_list or ["与你描述的任务可能相关"],
        }

    def _workflow_candidates(self, direct_ids: Sequence[str]) -> List[Dict[str, Any]]:
        selected = set(direct_ids)
        candidates = []
        for name, tool_ids in WORKFLOWS:
            overlap = selected & set(tool_ids)
            if not overlap:
                continue
            coverage = len(overlap) / max(1, min(len(tool_ids), len(selected)))
            if len(overlap) >= 2 or coverage >= 0.4:
                candidates.append({
                    "name": name,
                    "score": round(len(overlap) * 10 + coverage * 10, 2),
                    "steps": [
                        {"id": tool_id, "title": self.tool_by_id[tool_id]["title"]}
                        for tool_id in tool_ids
                    ],
                })
        candidates.sort(key=lambda item: -item["score"])
        return candidates[:2]

    def search(self, query: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        query = query.strip()
        if not query:
            raise ValueError("query 不能为空")

        special = self._special_mode(query)
        scored = self._score_tools(query)
        score_by_id = {item.tool["id"]: item for item in scored}

        if special:
            direct_ids = list(dict.fromkeys(special.get("relatedIds", [])))
            direct = []
            for index, tool_id in enumerate(direct_ids[:8]):
                scored_item = score_by_id.get(tool_id)
                direct.append(self._result_item(
                    tool_id,
                    scored_item.score if scored_item else max(1.0, 10.0 - index),
                    scored_item.reasons if scored_item else [],
                    "这是相邻能力，不代表已经解决全部问题",
                ))
            return {
                "query": query,
                "understanding": {
                    "concepts": sorted(self._query_concepts(query)),
                    "contextUsed": context or {},
                },
                "mode": special["mode"],
                "message": special["message"],
                "clarification": {
                    "question": special.get("question"),
                    "options": special.get("options", []),
                } if special.get("question") else None,
                "directResults": direct,
                "relatedResults": [],
                "workflows": [],
            }

        if not scored:
            return {
                "query": query,
                "understanding": {"concepts": [], "contextUsed": context or {}},
                "mode": "gap",
                "message": "暂时没有找到足够相关的工具。",
                "clarification": {
                    "question": "你最终希望得到什么结果，或者现在手上有什么材料？",
                    "options": [],
                },
                "directResults": [],
                "relatedResults": [],
                "workflows": [],
            }

        top_score = scored[0].score
        threshold = max(4.0, top_score * 0.34)
        direct_scored = [item for item in scored if item.score >= threshold][:6]
        direct_ids = [item.tool["id"] for item in direct_scored]

        related_scores: Dict[str, float] = {}
        related_reasons: Dict[str, str] = {}
        for rank, direct_item in enumerate(direct_scored[:4]):
            source_id = direct_item.tool["id"]
            for related_id in self.relation_graph[source_id]:
                if related_id in direct_ids:
                    continue
                relation_score = direct_item.score * (0.36 - rank * 0.04)
                if relation_score > related_scores.get(related_id, 0):
                    related_scores[related_id] = relation_score
                    related_reasons[related_id] = "常与“{}”连续使用".format(
                        direct_item.tool["title"]
                    )
            for next_id in self.next_graph[source_id]:
                if next_id not in direct_ids:
                    related_scores[next_id] = max(
                        related_scores.get(next_id, 0),
                        direct_item.score * 0.48,
                    )
                    related_reasons[next_id] = "完成“{}”后的常见下一步".format(
                        direct_item.tool["title"]
                    )
            for strong_id in STRONG_RELATIONS.get(source_id, []):
                if strong_id in direct_ids:
                    continue
                related_scores[strong_id] = max(
                    related_scores.get(strong_id, 0),
                    direct_item.score * (0.72 - rank * 0.04),
                )
                related_reasons[strong_id] = "与“{}”属于紧邻任务".format(
                    direct_item.tool["title"]
                )

        # 语义上有一定相关、但没有进入直接结果的候选，仍可出现在“可能相关”。
        for item in scored[:24]:
            tool_id = item.tool["id"]
            if tool_id in direct_ids:
                continue
            related_scores[tool_id] = max(
                related_scores.get(tool_id, 0),
                item.score * 0.32,
            )
            related_reasons.setdefault(tool_id, "表达与当前需求有一定关联")

        related_ranked = sorted(
            related_scores.items(),
            key=lambda pair: (-pair[1], pair[0]),
        )[:8]

        query_concepts = self._query_concepts(query)
        marker_count = sum(marker in query for marker in WORKFLOW_MARKERS)
        connector_count = sum(query.count(marker) for marker in (
            "，", "、", "再", "然后", "最后", "先", "还要", "并且",
        ))
        multi_intent = (
            (marker_count >= 1 and len(query_concepts) >= 2)
            or len(query_concepts) >= 3
            or len([item for item in direct_scored if item.score >= top_score * 0.65]) >= 4
            or (connector_count >= 2 and len(normalize(query)) >= 14)
        )
        mode = "workflow" if multi_intent else "direct"

        return {
            "query": query,
            "understanding": {
                "concepts": sorted(self._query_concepts(query)),
                "contextUsed": context or {},
                "grade": None,
                "subject": None,
            },
            "mode": mode,
            "message": "已找到多项与当前需求相关的工具。",
            "clarification": None,
            "directResults": [
                self._result_item(
                    item.tool["id"],
                    item.score,
                    item.reasons,
                )
                for item in direct_scored
            ],
            "relatedResults": [
                self._result_item(
                    tool_id,
                    score,
                    [],
                    related_reasons[tool_id],
                )
                for tool_id, score in related_ranked
            ],
            "workflows": self._workflow_candidates(direct_ids),
        }


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser(description="教师 AI 工具搜索路由")
    parser.add_argument("query", help="老师输入的自然语言需求")
    parser.add_argument("--pretty", action="store_true", help="格式化输出 JSON")
    args = parser.parse_args()

    router = SearchRouter()
    result = router.search(args.query)
    print(json.dumps(
        result,
        ensure_ascii=False,
        indent=2 if args.pretty else None,
    ))


if __name__ == "__main__":
    main()
