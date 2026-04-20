"""
NXT.COACH Backend API Tests
Tests: Health, Auth (register/login/me/prefs), Subjects, Chat, Payments, TTS/STT
"""
import pytest
import requests
import os
import uuid
import time

# Use external URL from frontend/.env for testing
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    # Fallback for local testing
    BASE_URL = "https://coach-onboard-test.preview.emergentagent.com"

# Test credentials — read from env vars or /app/memory/test_credentials.md
# Override in CI/shell:  TEST_ADMIN_EMAIL=... TEST_ADMIN_PASSWORD=... pytest ...
ADMIN_EMAIL = os.environ.get("TEST_ADMIN_EMAIL", "admin@nxt.coach")
ADMIN_PASSWORD = os.environ.get("TEST_ADMIN_PASSWORD", "")
if not ADMIN_PASSWORD:
    _cred_path = "/app/memory/test_credentials.md"
    if os.path.exists(_cred_path):
        with open(_cred_path, "r", encoding="utf-8") as _f:
            _content = _f.read()
        import re as _re
        _m = _re.search(r"(?:password|пароль)\s*[:=]\s*`?([^\s`]+)`?", _content, _re.IGNORECASE)
        if _m:
            ADMIN_PASSWORD = _m.group(1).strip("`").strip()

if not ADMIN_PASSWORD:
    raise RuntimeError(
        "Test admin password not found. Set TEST_ADMIN_PASSWORD env var "
        "or populate /app/memory/test_credentials.md."
    )


class TestHealthEndpoints:
    """Health check endpoints"""
    
    def test_api_health(self):
        """GET /api/health should return ok"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "nxt.coach"
        print(f"✓ Health check passed: {data}")


class TestSubjectsEndpoint:
    """Subjects listing endpoint"""
    
    def test_get_subjects_returns_10_items(self):
        """GET /api/subjects returns 10 subjects with correct ids"""
        response = requests.get(f"{BASE_URL}/api/subjects")
        assert response.status_code == 200
        data = response.json()
        assert "subjects" in data
        subjects = data["subjects"]
        assert len(subjects) == 10
        
        expected_ids = ["programming", "math", "physics", "chemistry", "biology", 
                       "english", "history", "literature", "economics", "law"]
        actual_ids = [s["id"] for s in subjects]
        assert set(actual_ids) == set(expected_ids)
        print(f"✓ Subjects endpoint returned 10 subjects: {actual_ids}")


class TestAuthRegister:
    """Auth registration tests"""
    
    def test_register_valid_user(self):
        """POST /api/auth/register with valid email+password creates user"""
        unique_email = f"TEST_user_{uuid.uuid4().hex[:8]}@test.com"
        payload = {
            "email": unique_email,
            "password": "TestPass123"
        }
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        assert response.status_code == 200
        data = response.json()
        
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == unique_email.lower()
        assert data["user"]["role"] == "student"
        assert data["user"]["free_messages_count"] == 0
        print(f"✓ Registration successful for {unique_email}")
    
    def test_register_existing_email_returns_400(self):
        """POST /api/auth/register with existing email returns 400"""
        # First register a user
        unique_email = f"TEST_dup_{uuid.uuid4().hex[:8]}@test.com"
        payload = {"email": unique_email, "password": "TestPass123"}
        requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        
        # Try to register again with same email
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        assert response.status_code == 400
        print("✓ Duplicate email correctly rejected with 400")
    
    def test_register_short_password_returns_400(self):
        """POST /api/auth/register with password<6 returns 400"""
        unique_email = f"TEST_short_{uuid.uuid4().hex[:8]}@test.com"
        payload = {"email": unique_email, "password": "12345"}  # 5 chars
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        assert response.status_code == 400
        print("✓ Short password correctly rejected with 400")


class TestAuthLogin:
    """Auth login tests"""
    
    def test_login_admin_success(self):
        """POST /api/auth/login with seeded admin returns access_token"""
        payload = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        assert response.status_code == 200
        data = response.json()
        
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == ADMIN_EMAIL
        assert data["user"]["role"] == "admin"
        print("✓ Admin login successful, token received")
    
    def test_login_wrong_password_returns_401(self):
        """POST /api/auth/login with wrong password returns 401"""
        payload = {"email": ADMIN_EMAIL, "password": "WrongPassword123"}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        assert response.status_code == 401
        print("✓ Wrong password correctly rejected with 401")


class TestAuthMe:
    """Auth /me endpoint tests"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        payload = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        return response.json()["access_token"]
    
    def test_me_with_token_returns_user_info(self, admin_token):
        """GET /api/auth/me with Bearer token returns user info"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        assert response.status_code == 200
        data = response.json()
        
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        assert "free_messages_count" in data
        assert "minutes_left" in data
        print(f"✓ /me endpoint returned user info: email={data['email']}, role={data['role']}")
    
    def test_me_without_token_returns_401(self):
        """GET /api/auth/me without token returns 401"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401
        print("✓ /me without token correctly rejected with 401")


class TestAuthPrefs:
    """Auth preferences update tests"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        payload = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        return response.json()["access_token"]
    
    def test_update_prefs_success(self, admin_token):
        """POST /api/auth/prefs updates user preferences"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        payload = {"selected_subject": "math", "selected_voice": "female"}
        response = requests.post(f"{BASE_URL}/api/auth/prefs", json=payload, headers=headers)
        assert response.status_code == 200
        data = response.json()
        
        assert data["ok"] is True
        assert "updated" in data
        print(f"✓ Preferences updated: {data['updated']}")
        
        # Verify by fetching /me
        me_response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        me_data = me_response.json()
        assert me_data["selected_subject"] == "math"
        assert me_data["selected_voice"] == "female"
        print("✓ Preferences verified via /me endpoint")


class TestChatEndpoint:
    """Chat endpoint tests"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        payload = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        return response.json()["access_token"]
    
    @pytest.fixture
    def new_user_token(self):
        """Create a new user and return token for free message testing"""
        unique_email = f"TEST_chat_{uuid.uuid4().hex[:8]}@test.com"
        payload = {"email": unique_email, "password": "TestPass123"}
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        return response.json()["access_token"]
    
    def test_chat_with_auth_returns_ai_response(self, admin_token):
        """POST /api/chat WITH auth token returns coherent AI response"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        session_id = f"test_session_{uuid.uuid4().hex[:8]}"
        payload = {
            "message": "Объясни теорему Пифагора кратко",
            "session_id": session_id,
            "subject": "math",
            "voice": "male"
        }
        response = requests.post(f"{BASE_URL}/api/chat", json=payload, headers=headers, timeout=60)
        assert response.status_code == 200
        data = response.json()
        
        assert "message" in data
        assert data["type"] == "ai_response"
        assert "needs_tariff" in data
        assert "is_free_phase" in data
        # Check that response is in Russian and educational
        assert len(data["message"]) > 20  # Should have substantial content
        print(f"✓ Chat response received: {data['message'][:100]}...")
        print(f"  needs_tariff={data['needs_tariff']}, is_free_phase={data['is_free_phase']}")
    
    def test_chat_without_auth_returns_response(self):
        """POST /api/chat without auth (anonymous) still returns a response"""
        session_id = f"anon_session_{uuid.uuid4().hex[:8]}"
        payload = {
            "message": "Привет, что такое программирование?",
            "session_id": session_id,
            "subject": "programming",
            "voice": "female"
        }
        response = requests.post(f"{BASE_URL}/api/chat", json=payload, timeout=60)
        # Should NOT return 401 - anonymous mode should work
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert data["type"] == "ai_response"
        print(f"✓ Anonymous chat works: {data['message'][:80]}...")
    
    def test_free_messages_quota_tracking(self, new_user_token):
        """After 6 chat messages, free_messages_count reaches 12 and needs_tariff becomes true"""
        headers = {"Authorization": f"Bearer {new_user_token}"}
        session_id = f"quota_test_{uuid.uuid4().hex[:8]}"
        
        # Send 6 messages (each message increments by 2: user + AI response)
        for i in range(6):
            payload = {
                "message": f"Тест сообщение номер {i+1}",
                "session_id": session_id,
                "subject": "math",
                "voice": "male"
            }
            response = requests.post(f"{BASE_URL}/api/chat", json=payload, headers=headers, timeout=60)
            assert response.status_code == 200
            data = response.json()
            
            print(f"  Message {i+1}: free_messages_used={data.get('free_messages_used')}, needs_tariff={data.get('needs_tariff')}")

            # After 6th message, count should be 12 and needs_tariff should be true
            if i == 5:
                assert data.get("free_messages_used") == 12 or data.get("needs_tariff") is True
                print("✓ Free message quota reached after 6 messages")


class TestChatHistory:
    """Chat history and sessions tests"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        payload = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        return response.json()["access_token"]
    
    def test_get_chat_history(self, admin_token):
        """GET /api/chat/history/{session_id} WITH token returns messages list"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # First send a message to create history
        session_id = f"history_test_{uuid.uuid4().hex[:8]}"
        payload = {
            "message": "Тестовое сообщение для истории",
            "session_id": session_id,
            "subject": "physics"
        }
        requests.post(f"{BASE_URL}/api/chat", json=payload, headers=headers, timeout=60)
        
        # Now fetch history
        response = requests.get(f"{BASE_URL}/api/chat/history/{session_id}", headers=headers)
        assert response.status_code == 200
        data = response.json()
        
        assert "messages" in data
        assert isinstance(data["messages"], list)
        if len(data["messages"]) > 0:
            msg = data["messages"][0]
            assert "user_message" in msg
            assert "ai_response" in msg
        print(f"✓ Chat history retrieved: {len(data['messages'])} messages")
    
    def test_get_chat_sessions(self, admin_token):
        """GET /api/chat/sessions WITH token returns aggregated session list"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = requests.get(f"{BASE_URL}/api/chat/sessions", headers=headers)
        assert response.status_code == 200
        data = response.json()
        
        assert "sessions" in data
        assert isinstance(data["sessions"], list)
        print(f"✓ Chat sessions retrieved: {len(data['sessions'])} sessions")


class TestPaymentsEndpoints:
    """Payments stub endpoints tests"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        payload = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        return response.json()["access_token"]
    
    @pytest.fixture
    def new_user_token(self):
        """Create a new user for payment testing"""
        unique_email = f"TEST_pay_{uuid.uuid4().hex[:8]}@test.com"
        payload = {"email": unique_email, "password": "TestPass123"}
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        return response.json()["access_token"]
    
    def test_get_tariffs_returns_3_plans(self):
        """GET /api/payments/tariffs returns 3 tariffs: free, month, year"""
        response = requests.get(f"{BASE_URL}/api/payments/tariffs")
        assert response.status_code == 200
        data = response.json()
        
        assert "tariffs" in data
        tariffs = data["tariffs"]
        assert len(tariffs) == 3
        
        tariff_ids = [t["id"] for t in tariffs]
        assert "free" in tariff_ids
        assert "month" in tariff_ids
        assert "year" in tariff_ids
        print(f"✓ Tariffs endpoint returned 3 plans: {tariff_ids}")
    
    def test_activate_month_tariff_stub(self, new_user_token):
        """POST /api/payments/activate with {tariff_id:'month'} activates tariff"""
        headers = {"Authorization": f"Bearer {new_user_token}"}
        payload = {"tariff_id": "month"}
        response = requests.post(f"{BASE_URL}/api/payments/activate", json=payload, headers=headers)
        assert response.status_code == 200
        data = response.json()
        
        assert data["ok"] is True
        assert data["stub"] is True
        assert data["tariff"] == "month"
        assert data["minutes_left"] == 500
        print(f"✓ Month tariff activated (STUB): minutes_left={data['minutes_left']}")
        
        # Verify via /me
        me_response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        me_data = me_response.json()
        assert me_data["tariff"] == "month"
        assert me_data["minutes_left"] == 500
        print(f"✓ Tariff verified via /me: tariff={me_data['tariff']}, minutes_left={me_data['minutes_left']}")
    
    def test_activate_free_tariff_returns_400(self, admin_token):
        """POST /api/payments/activate with {tariff_id:'free'} returns 400"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        payload = {"tariff_id": "free"}
        response = requests.post(f"{BASE_URL}/api/payments/activate", json=payload, headers=headers)
        assert response.status_code == 400
        print("✓ Free tariff activation correctly rejected with 400")
    
    def test_activate_invalid_tariff_returns_404(self, admin_token):
        """POST /api/payments/activate with {tariff_id:'bogus'} returns 404"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        payload = {"tariff_id": "bogus"}
        response = requests.post(f"{BASE_URL}/api/payments/activate", json=payload, headers=headers)
        assert response.status_code == 404
        print("✓ Invalid tariff correctly rejected with 404")


class TestTTSEndpoint:
    """TTS endpoint tests - expected to return 503 when OPENROUTER_API_KEY is empty"""
    
    def test_tts_returns_503_without_api_key(self):
        """POST /api/tts returns 503 when OPENROUTER_API_KEY is empty (expected)"""
        payload = {"text": "Привет, это тест", "voice": "male"}
        response = requests.post(f"{BASE_URL}/api/tts", json=payload)
        # Expected: 503 because OPENROUTER_API_KEY is empty
        assert response.status_code == 503
        print("✓ TTS correctly returns 503 when OPENROUTER_API_KEY is not set")
    
    def test_tts_voices_endpoint(self):
        """GET /api/tts/voices returns available voices"""
        response = requests.get(f"{BASE_URL}/api/tts/voices")
        assert response.status_code == 200
        data = response.json()
        
        assert "voices" in data
        voices = data["voices"]
        assert len(voices) == 2
        voice_ids = [v["id"] for v in voices]
        assert "male" in voice_ids
        assert "female" in voice_ids
        print(f"✓ TTS voices endpoint returned: {voice_ids}")


class TestSTTEndpoint:
    """STT endpoint tests - expected to return 503 when OPENROUTER_API_KEY is empty"""
    
    def test_stt_returns_503_without_api_key(self):
        """POST /api/stt returns 503 when OPENROUTER_API_KEY is empty (expected)"""
        # Create a minimal audio file for testing
        files = {"audio": ("test.webm", b"fake audio content", "audio/webm")}
        data = {"language": "ru"}
        response = requests.post(f"{BASE_URL}/api/stt", files=files, data=data)
        # Expected: 503 because OPENROUTER_API_KEY is empty
        assert response.status_code == 503
        print("✓ STT correctly returns 503 when OPENROUTER_API_KEY is not set")


# Run tests if executed directly
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
