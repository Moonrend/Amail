import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatMailAddress, normalizeAddressList, parseAddressField, resolveFrom } from './from-address.js'

test('parseAddressField: Name <email>', () => {
  assert.deepEqual(parseAddressField('张三 <other@x.com>'), { name: '张三', address: 'other@x.com' })
})

test('parseAddressField: bare email is address, bare name is name', () => {
  assert.deepEqual(parseAddressField('a@b.com'), { address: 'a@b.com' })
  assert.deepEqual(parseAddressField('张三'), { name: '张三' })
})

test('formatMailAddress uses Name <email> when name exists', () => {
  assert.equal(formatMailAddress('张三', 'noreply@x.com'), '张三 <noreply@x.com>')
  assert.equal(formatMailAddress('', 'noreply@x.com'), 'noreply@x.com')
})

test('resolveFrom always uses provider email, keeps API display name', () => {
  const config = { fromAddress: 'noreply@x.com', fromName: '默认名', username: 'user@x.com' }
  assert.equal(resolveFrom('张三 <other@y.com>', config), '张三 <noreply@x.com>')
  assert.equal(resolveFrom('张三', config), '张三 <noreply@x.com>')
  assert.equal(resolveFrom('other@y.com', config), '默认名 <noreply@x.com>')
  assert.equal(resolveFrom(undefined, config), '默认名 <noreply@x.com>')
})

test('resolveFrom falls back to username when from_address is empty', () => {
  assert.equal(
    resolveFrom('李四', { fromAddress: null, fromName: null, username: 'smtp@x.com' }),
    '李四 <smtp@x.com>',
  )
})

test('resolveFrom throws when provider has no sending address', () => {
  assert.throws(
    () => resolveFrom('张三', { fromAddress: null, fromName: null, username: null }),
    /发件通道未配置发件地址/,
  )
})

test('normalizeAddressList formats name+email pairs', () => {
  assert.deepEqual(
    normalizeAddressList(['Alice <a@b.com>', 'c@d.com']),
    ['Alice <a@b.com>', 'c@d.com'],
  )
})
