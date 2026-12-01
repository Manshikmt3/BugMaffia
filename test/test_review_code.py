import json
import os
import sys
import unittest
from unittest.mock import MagicMock, patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import review_code


def _valid_review_json():
    return json.dumps(
        {
            "summary": "Adds two numbers.",
            "bugs": [],
            "optimizations": [],
            "readability": [],
            "refactored": "def add(a, b):\n    return a + b",
            "explanation": "Simple function.",
            "qualityScore": 9,
        }
    )


class TestReviewCodeRetry(unittest.TestCase):
    def setUp(self):
        self.env_patch = patch.dict(
            os.environ,
            {"GEMINI_API_KEY": "test-valid-key", "GEMINI_MODEL": "gemini-3.8-flash"},
        )
        self.env_patch.start()

    def tearDown(self):
        self.env_patch.stop()

    @patch("google.genai.Client")
    def test_sends_review_to_google_genai_and_parses_response(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.return_value = MagicMock(
            text=_valid_review_json()
        )

        result = review_code.review_code("def add(a, b): return a + b", "python")

        self.assertEqual(result["summary"], "Adds two numbers.")
        mock_client_cls.assert_called_once()
        self.assertEqual(
            mock_client.models.generate_content.call_args.kwargs["model"],
            "gemini-3.8-flash",
        )

    @patch.dict(os.environ, {"GEMINI_API_KEY": ""})
    @patch("google.genai.Client")
    def test_missing_api_key_fails_before_calling_sdk(self, mock_client_cls):
        with self.assertRaisesRegex(ValueError, "GEMINI_API_KEY is not configured"):
            review_code.review_code("x = 1", "python")

        mock_client_cls.assert_not_called()

    @patch("review_code.time.sleep")
    @patch("google.genai.Client")
    def test_invalid_api_key_fails_without_retry(self, mock_client_cls, mock_sleep):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.side_effect = Exception(
            "401 API_KEY_INVALID"
        )

        with self.assertRaisesRegex(RuntimeError, "authentication failed"):
            review_code.review_code("x = 1", "python")

        self.assertEqual(mock_client.models.generate_content.call_count, 1)
        mock_sleep.assert_not_called()

    @patch("google.genai.Client")
    def test_malformed_model_response_is_not_returned_as_a_success(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.return_value = MagicMock(
            text="not valid JSON"
        )

        with self.assertRaisesRegex(RuntimeError, "invalid response"):
            review_code.review_code("x = 1", "python")

    @patch("review_code.random.uniform", return_value=0.25)
    @patch("review_code.time.sleep")
    @patch("google.genai.Client")
    def test_retries_transient_503_with_exponential_backoff_and_succeeds(
        self, mock_client_cls, mock_sleep, _mock_jitter
    ):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        ok_resp = MagicMock(text=_valid_review_json())
        mock_client.models.generate_content.side_effect = [
            Exception("503 UNAVAILABLE"),
            Exception("500 INTERNAL"),
            ok_resp,
        ]

        result = review_code.review_code("def add(a, b): return a + b", "python")

        self.assertEqual(result["summary"], "Adds two numbers.")
        self.assertEqual(mock_client.models.generate_content.call_count, 3)
        self.assertEqual([c.args[0] for c in mock_sleep.call_args_list], [1.25, 2.25])

    @patch("review_code.random.uniform", return_value=0.0)
    @patch("review_code.time.sleep")
    @patch("google.genai.Client")
    def test_all_retries_fail_returns_clean_unavailable_message(
        self, mock_client_cls, mock_sleep, _mock_jitter
    ):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.side_effect = [
            Exception("503 UNAVAILABLE"),
            Exception("502 BAD GATEWAY"),
            Exception("504 DEADLINE_EXCEEDED"),
        ]

        with self.assertRaises(RuntimeError) as ctx:
            review_code.review_code("x = 1", "python")

        self.assertEqual(
            str(ctx.exception),
            "Gemini is temporarily unavailable. Please try again shortly.",
        )
        self.assertEqual(mock_client.models.generate_content.call_count, 3)
        self.assertEqual([c.args[0] for c in mock_sleep.call_args_list], [1.0, 2.0])

    @patch("review_code.time.sleep")
    @patch("google.genai.Client")
    def test_daily_quota_429_fails_fast_without_retries(self, mock_client_cls, mock_sleep):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.side_effect = Exception(
            "429 RESOURCE_EXHAUSTED: GenerateRequestsPerDayPerProjectPerModel-FreeTier exceeded. Please retry in 17h45s."
        )

        with self.assertRaises(RuntimeError) as ctx:
            review_code.review_code("x = 1", "python")

        self.assertIn("daily free-tier quota exceeded", str(ctx.exception))
        self.assertEqual(mock_client.models.generate_content.call_count, 1)
        mock_sleep.assert_not_called()

    @patch("review_code.time.sleep")
    @patch("google.genai.Client")
    def test_respects_retry_after_when_provided(self, mock_client_cls, mock_sleep):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        ok_resp = MagicMock(text=_valid_review_json())
        mock_client.models.generate_content.side_effect = [
            Exception("429 RESOURCE_EXHAUSTED: Retry-After: 7"),
            ok_resp,
        ]

        result = review_code.review_code("x = 1", "python")
        self.assertEqual(result["qualityScore"], 9)
        self.assertEqual([c.args[0] for c in mock_sleep.call_args_list], [7.0])

    @patch("review_code.time.sleep")
    @patch("google.genai.Client")
    def test_does_not_retry_non_transient_errors(self, mock_client_cls, mock_sleep):
        for err in (
            Exception("401 API_KEY_INVALID"),
            Exception("403 PERMISSION_DENIED"),
            Exception("400 INVALID_ARGUMENT"),
            Exception("404 NOT_FOUND"),
        ):
            mock_client = MagicMock()
            mock_client_cls.return_value = mock_client
            mock_client.models.generate_content.side_effect = err
            mock_sleep.reset_mock()

            with self.assertRaises(RuntimeError):
                review_code.review_code("x = 1", "python")

            self.assertEqual(mock_client.models.generate_content.call_count, 1)
            mock_sleep.assert_not_called()


if __name__ == "__main__":
    unittest.main()
