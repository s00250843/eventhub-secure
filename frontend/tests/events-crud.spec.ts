import { expect, test, type Locator, type Page } from '@playwright/test';

const credentials = {
  email: 'admin@gmail.com',
  password: 'password',
};

function createAccessToken() {
  const payload = {
    userId: 'admin-user-id',
    email: credentials.email,
    name: 'Admin User',
    role: 'admin',
    exp: Math.floor(Date.now() / 1000) + 60 * 60,
  };

  return `header.${Buffer.from(JSON.stringify(payload)).toString('base64')}.signature`;
}

async function setupApiMocks(page: Page) {
  let nextId = 2;
  let events = [
    {
      _id: '1',
      name: 'Seeded Tech Meetup',
      description: 'Initial event available on the events page.',
      date: '2026-12-15T19:30:00.000Z',
      location: 'Galway',
      participants: [],
      createdAt: '2026-03-01T10:00:00.000Z',
      updatedAt: '2026-03-01T10:00:00.000Z',
    },
  ];

  await page.route('http://localhost:3000/auth', async (route) => {
    const request = route.request();
    const body = request.postDataJSON() as { email?: string; password?: string };

    if (body.email === credentials.email && body.password === credentials.password) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ accessToken: createAccessToken() }),
      });
      return;
    }

    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Incorrect email or password' }),
    });
  });

  await page.route('http://localhost:3000/events', async (route) => {
    const method = route.request().method();

    if (method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(events),
      });
      return;
    }

    if (method === 'POST') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const event = {
        _id: String(nextId++),
        participants: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...body,
      };

      events = [...events, event];

      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(event),
      });
      return;
    }

    await route.fallback();
  });

  await page.route(/http:\/\/localhost:3000\/events\/[^/]+$/, async (route) => {
    const method = route.request().method();
    const id = route.request().url().split('/').pop() ?? '';
    const existingEvent = events.find((event) => event._id === id);

    if (!existingEvent) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Not found' }),
      });
      return;
    }

    if (method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(existingEvent),
      });
      return;
    }

    if (method === 'PUT') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const updatedEvent = {
        ...existingEvent,
        ...body,
        updatedAt: new Date().toISOString(),
      };

      events = events.map((event) => (event._id === id ? updatedEvent : event));

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(updatedEvent),
      });
      return;
    }

    if (method === 'DELETE') {
      events = events.filter((event) => event._id !== id);

      await route.fulfill({
        status: 204,
        body: '',
      });
      return;
    }

    await route.fallback();
  });
}

async function login(page: Page) {
  await page.goto('/login');
  await page.getByTestId('login-email-input').fill(credentials.email);
  await page.getByTestId('login-password-input').fill(credentials.password);
  await page.getByTestId('login-submit-button').click();
  await expect(page).toHaveURL(/\/events$/);
}

function eventCard(page: Page, eventName: string): Locator {
  return page.getByTestId('event-card').filter({
    has: page.getByTestId('event-name').filter({ hasText: eventName }),
  });
}

async function createEvent(page: Page, eventName: string) {
  await page.getByTestId('new-event-button').click();
  await expect(page).toHaveURL(/\/events\/new$/);

  const nameInput = page.getByTestId('event-name-input');
  await nameInput.click();
  await nameInput.pressSequentially(eventName);

  const descriptionInput = page.getByTestId('event-description-input');
  await descriptionInput.click();
  await descriptionInput.pressSequentially(`Description for ${eventName}`);

  await page.getByTestId('event-date-input').evaluate((element, value) => {
    const input = element as HTMLInputElement;
    input.value = value as string;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, '2026-12-20T19:30');

  const locationInput = page.getByTestId('event-location-input');
  await locationInput.click();
  await locationInput.pressSequentially('Dublin');

  await page.getByTestId('submit-event-button').click();

  await expect(page).toHaveURL(/\/events$/);
  await expect(eventCard(page, eventName)).toBeVisible();
}

test.describe.serial('event CRUD', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page);
  });

  test('logs in', async ({ page }) => {
    await login(page);
    await expect(page.getByTestId('new-event-button')).toBeVisible();
  });

  test('creates an event', async ({ page }) => {
    const eventName = `Playwright Create ${Date.now()}`;
    await login(page);
    await createEvent(page, eventName);
  });

  test('edits an event', async ({ page }) => {
    const originalName = `Playwright Edit ${Date.now()}`;
    const updatedName = `${originalName} Updated`;

    await login(page);
    await createEvent(page, originalName);

    await eventCard(page, originalName).getByTestId('edit-event-button').click();
    await expect(page).toHaveURL(/\/events\/edit\//);

    const editNameInput = page.getByTestId('event-name-input');
    await editNameInput.click();
    await editNameInput.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await editNameInput.press('Backspace');
    await editNameInput.pressSequentially(updatedName);

    const editDescriptionInput = page.getByTestId('event-description-input');
    await editDescriptionInput.click();
    await editDescriptionInput.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await editDescriptionInput.press('Backspace');
    await editDescriptionInput.pressSequentially(`Updated description for ${updatedName}`);

    await page.getByTestId('submit-event-button').click();

    await expect(page).toHaveURL(/\/events$/);
    await expect(eventCard(page, updatedName)).toBeVisible();
  });

  test('deletes an event', async ({ page }) => {
    const eventName = `Playwright Delete ${Date.now()}`;

    await login(page);
    await createEvent(page, eventName);

    page.once('dialog', async (dialog) => {
      await dialog.accept();
    });

    await eventCard(page, eventName).getByTestId('delete-event-button').click();
    await expect(eventCard(page, eventName)).toHaveCount(0);
  });
});
