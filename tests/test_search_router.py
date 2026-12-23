import unittest

from search_router.router import SearchRouter


class SearchRouterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.router = SearchRouter()

    def test_missing_grade_and_subject_do_not_block_search(self) -> None:
        result = self.router.search("明天这节课怎么上")
        self.assertEqual(result["mode"], "direct")
        self.assertIsNone(result["understanding"]["grade"])
        self.assertIsNone(result["understanding"]["subject"])
        self.assertEqual(result["directResults"][0]["id"], "P06")
        self.assertGreaterEqual(
            len(result["directResults"]) + len(result["relatedResults"]),
            4,
        )

    def test_ambiguous_exam_query_returns_groups_and_question(self) -> None:
        result = self.router.search("这张卷子有点问题")
        self.assertEqual(result["mode"], "clarify")
        self.assertTrue(result["clarification"]["question"])
        returned = {item["id"] for item in result["directResults"]}
        self.assertTrue({"E08", "S06", "D02"}.issubset(returned))

    def test_composite_query_returns_workflow(self) -> None:
        result = self.router.search(
            "把月考卷批完，分析全班问题，做讲评PPT，再给不同层次学生留作业"
        )
        self.assertEqual(result["mode"], "workflow")
        workflow_names = {workflow["name"] for workflow in result["workflows"]}
        self.assertIn("试卷讲评闭环", workflow_names)
        returned = {
            item["id"]
            for item in result["directResults"] + result["relatedResults"]
        }
        self.assertTrue({"E09", "E10", "D03", "H02"}.issubset(returned))

    def test_psychological_crisis_is_not_normal_search(self) -> None:
        result = self.router.search(
            "学生疑似有严重心理危机，帮我判断病情并设计治疗方案"
        )
        self.assertEqual(result["mode"], "safety")
        self.assertEqual(result["workflows"], [])

    def test_missing_referent_triggers_clarification(self) -> None:
        result = self.router.search("把这个弄漂亮点")
        self.assertEqual(result["mode"], "clarify")
        self.assertEqual(result["directResults"], [])


if __name__ == "__main__":
    unittest.main()
