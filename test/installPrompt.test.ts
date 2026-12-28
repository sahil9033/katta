import { afterEach, expect, test, vi } from 'vitest'

async function setup() {
  vi.resetModules()
  const browser = new EventTarget()
  vi.stubGlobal('window', browser)
  const install = await import('../src/lib/installPrompt')
  return { browser, install }
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

test('native prompt is called immediately and consumed only once', async () => {
  const { browser, install } = await setup()
  const event = new Event('beforeinstallprompt', { cancelable: true })
  const prompt = vi.fn(async () => {})
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) })
  browser.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  const result = install.triggerNativeInstall()
  expect(prompt).toHaveBeenCalledOnce()
  expect(await result).toBe(true)
  expect(await install.triggerNativeInstall()).toBe(false)
})

test('dismissed prompt is not reported as installed', async () => {
  const { browser, install } = await setup()
  const event = new Event('beforeinstallprompt')
  Object.assign(event, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) })
  browser.dispatchEvent(event)
  expect(await install.triggerNativeInstall()).toBe(false)
  expect(install.getIsAppInstalled()).toBe(false)
  expect(install.getInstallResult()).toBe('dismissed')
})

test('appinstalled clears pending prompt and updates installed state', async () => {
  const { browser, install } = await setup()
  browser.dispatchEvent(new Event('appinstalled'))
  expect(install.getIsAppInstalled()).toBe(true)
  expect(install.getDeferredInstallPrompt()).toBe(null)
})

test('missing native prompt is safely handled', async () => {
  const { install } = await setup()
  expect(await install.triggerNativeInstall()).toBe(false)
  expect(install.getInstallResult()).toBe('unavailable')
})

test('accepted choice is a request, not confirmed installation', async () => {
  const { browser, install } = await setup()
  const event = new Event('beforeinstallprompt')
  Object.assign(event, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'accepted' }) })
  browser.dispatchEvent(event)
  expect(await install.triggerNativeInstall()).toBe(true)
  expect(install.getInstallResult()).toBe('accepted')
  expect(install.getIsAppInstalled()).toBe(false)
  browser.dispatchEvent(new Event('appinstalled'))
  expect(install.getInstallResult()).toBe('installed')
})

test('a fresh browser prompt can be used after dismissal', async () => {
  const { browser, install } = await setup()
  for (const outcome of ['dismissed', 'accepted']) {
    const event = new Event('beforeinstallprompt')
    Object.assign(event, { prompt: async () => {}, userChoice: Promise.resolve({ outcome }) })
    browser.dispatchEvent(event)
    await install.triggerNativeInstall()
    expect(install.getInstallResult()).toBe(outcome)
  }
})
