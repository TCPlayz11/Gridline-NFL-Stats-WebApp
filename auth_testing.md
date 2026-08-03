# Auth Testing Playbook (Gridline)

Emergent-managed Google OAuth. Guest-friendly app — most reads work without auth.

## 1. Seed a Test Session
```
mongosh --eval "
use('test_database');
var userId = 'test-user-' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({
  user_id: userId,
  email: 'test.user.' + Date.now() + '@example.com',
  name: 'Test Fan',
  picture: 'https://via.placeholder.com/150',
  favorite_team: 'NE',
  theme: 'light',
  created_at: new Date()
});
db.user_sessions.insertOne({
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000).toISOString(),
  created_at: new Date().toISOString()
});
print('SESSION=' + sessionToken);
print('USERID=' + userId);
"
```

## 2. Verify backend
```
curl -X GET "$BACKEND/api/auth/me" -H "Authorization: Bearer $SESSION"
curl -X PATCH "$BACKEND/api/auth/me" -H "Authorization: Bearer $SESSION" -H "Content-Type: application/json" -d '{"favorite_team":"KC"}'
```

## 3. Browser (Playwright)
```
await page.context.add_cookies([{
  "name": "session_token",
  "value": "SESSION_TOKEN_HERE",
  "domain": "gridline-ai.preview.emergentagent.com",
  "path": "/",
  "httpOnly": True,
  "secure": True,
  "sameSite": "None"
}])
```

## Success indicators
- /api/auth/me returns user (with user_id, favorite_team, theme)
- Home shows greeting with user's name
- Settings shows account card with email
