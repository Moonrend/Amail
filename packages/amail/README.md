# @wydev/amail

Amail Node SDK（1.3.0）。发件邮箱由通道「发件人覆盖」决定，不必传真实 From。

## 安装

```bash
npm install @wydev/amail
```

## 使用

```typescript
import { Amail } from '@wydev/amail';

const amail = new Amail('am_your_api_key', {
  baseUrl: 'https://amail.your-domain.com',
});

const { data, error } = await amail.emails.send({
  to: 'user@example.com',
  subject: '你好',
  html: '<h1>测试邮件</h1>',
});

if (error) {
  console.error(error);
} else {
  console.log('已发送:', data.id);
}
```

## API

### `new Amail(key?, options?)`

创建客户端。

- `key`：API Key，可从 `AMAIL_API_KEY` 读取。
- `options.baseUrl`：服务地址，默认 `http://localhost:3000`。
- `options.userAgent`：自定义 User-Agent。
- `options.providerId`：默认 SMTP 通道 ID，省略为 `auto`。可从 `AMAIL_PROVIDER_ID` 读取。

### `amail.emails`

#### `emails.send(payload, options?)`

发送单封邮件。等同 `emails.create()`。

`providerId` 可省略（默认 `auto`），也可在初始化或单次发送时指定。`from` 只需传显示名，实际发件邮箱由通道配置覆盖。

```typescript
const { data, error } = await amail.emails.send({
  from: '示例',
  to: ['user1@example.com', 'user2@example.com'],
  subject: '你好',
  html: '<p>测试邮件</p>',
  text: '测试邮件',
  cc: 'cc@example.com',
  bcc: 'bcc@example.com',
  replyTo: 'reply@example.com',
  headers: { 'X-Trace': 'demo' },
  tags: [{ name: 'type', value: 'test' }],
  scheduledAt: '2024-12-01T12:00:00Z',
}, {
  idempotencyKey: 'unique-key-123',
});
```

#### `emails.get(id)` / `emails.list(options?)`

```typescript
await amail.emails.get('email_id');
await amail.emails.list({ limit: 10 });
await amail.emails.list({ limit: 10, after: 'email_id' });
```

#### `emails.update(id, payload)` / `emails.cancel(id)` / `emails.remove(id)`

改期尚未发出的定时邮件；取消排队或定时邮件（`remove` 走 `DELETE`）。

```typescript
await amail.emails.update('email_id', { scheduledAt: 'in 10 minutes' });
await amail.emails.cancel('email_id');
```

#### `emails.providers()`

```typescript
const { data } = await amail.emails.providers();
```

### `amail.batch`

#### `batch.send(payload, options?)`

批量发送。等同 `batch.create()`。不支持附件。

```typescript
const { data, error } = await amail.batch.send([
  { to: 'user1@example.com', subject: '你好 1', html: '<p>测试邮件 1</p>' },
  { to: 'user2@example.com', subject: '你好 2', html: '<p>测试邮件 2</p>' },
], { batchValidation: 'permissive' });
```

## 错误

API 错误返回 `{ data, error }`。

```typescript
const { data, error } = await amail.emails.send({ ... });

if (error) {
  console.log(error.statusCode);
  console.log(error.name);
  console.log(error.message);
}
```

## 从 Resend 迁移

```typescript
import { Resend } from 'resend';
const resend = new Resend('re_xxx');

import { Amail } from '@wydev/amail';
const amail = new Amail('am_xxx', { baseUrl: 'https://amail.your-domain.com' });
```

Amail 会按通道的「发件人覆盖」填写发件邮箱；`providerId` 默认 `auto`。

## 许可证

MIT
