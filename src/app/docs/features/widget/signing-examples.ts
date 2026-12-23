export const signingExamples = [
  {
    "title": "Node.js / Express",
    "language": "javascript",
    "code": "// Server only. Example requires Express to be installed in your app.\nconst { createHmac } = require('node:crypto');\n\nfunction signWidgetUser(secret) {\n  const identity = {\n    userID: 'test-user-123', email: 'test-user@example.invalid',\n    name: 'Test User', timestamp: Math.floor(Date.now() / 1000), custom_fields: {},\n  };\n  const payload = JSON.stringify(['faddy-widget-v2', identity.userID,\n    identity.email.trim().toLowerCase(), String(identity.timestamp),\n    identity.name.trim() || null, identity.custom_fields]);\n  identity.hash = createHmac('sha256', secret).update(payload).digest('hex');\n  return identity;\n}\n\n// Example: register only after your authentication middleware has run.\n// app.get('/widget-identity', requireLogin, (req, res) => {\n//   Replace the fake values in signWidgetUser with req.user's trusted values.\n//   res.set('Cache-Control', 'no-store').json(signWidgetUser(process.env.WIDGET_SECRET));\n// });"
  },
  {
    "title": "Next.js",
    "language": "javascript",
    "code": "// Server only: app/api/widget-identity/route.js\nimport { createHmac } from 'node:crypto';\n\nfunction signWidgetUser(secret) {\n  const identity = {\n    userID: 'test-user-123', email: 'test-user@example.invalid',\n    name: 'Test User', timestamp: Math.floor(Date.now() / 1000), custom_fields: {},\n  };\n  const payload = JSON.stringify(['faddy-widget-v2', identity.userID,\n    identity.email.trim().toLowerCase(), String(identity.timestamp),\n    identity.name.trim() || null, identity.custom_fields]);\n  identity.hash = createHmac('sha256', secret).update(payload).digest('hex');\n  return identity;\n}\n\n// In GET(), first verify the server session and replace the fake user above\n// with its values. Then return:\n// return Response.json(signWidgetUser(process.env.WIDGET_SECRET), {\n//   headers: { 'Cache-Control': 'no-store' }\n// });"
  },
  {
    "title": "Python",
    "language": "python",
    "code": "# Server only; Python standard library.\nimport hashlib\nimport hmac\nimport json\nimport time\n\ndef sign_widget_user(secret):\n    identity = {\n        'userID': 'test-user-123', 'email': 'test-user@example.invalid',\n        'name': 'Test User', 'timestamp': int(time.time()), 'custom_fields': {},\n    }\n    payload = json.dumps([\n        'faddy-widget-v2', identity['userID'], identity['email'].strip().lower(),\n        str(identity['timestamp']), identity['name'].strip() or None, identity['custom_fields'],\n    ], ensure_ascii=False, separators=(',', ':'))\n    identity['hash'] = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()\n    return identity\n\n# In your authenticated endpoint, replace the fake values with session values,\n# then return sign_widget_user(secret_from_server_environment) as no-store JSON."
  },
  {
    "title": "PHP",
    "language": "php",
    "code": "<?php\n// Server only. Read $secret from your server environment.\nfunction signWidgetUser(string $secret): array {\n    $identity = [\n        'userID' => 'test-user-123', 'email' => 'test-user@example.invalid',\n        'name' => 'Test User', 'timestamp' => time(), 'custom_fields' => (object) [],\n    ];\n    $payload = json_encode([\n        'faddy-widget-v2', $identity['userID'], strtolower(trim($identity['email'])),\n        (string) $identity['timestamp'], trim($identity['name']) ?: null, $identity['custom_fields'],\n    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR);\n    $identity['hash'] = hash_hmac('sha256', $payload, $secret);\n    return $identity;\n}\n\n// In your authenticated endpoint, replace the fake values with session values,\n// then return signWidgetUser($secret) as JSON with Cache-Control: no-store."
  }
];
