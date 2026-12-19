import jwt from 'jsonwebtoken';
import request from 'supertest';

jest.mock('../../ts-common/auth-account');

const mockConnection = {
  query: jest.fn(),
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn(),
};

jest.mock('../../ts-common/database', () => ({
  db: {
    query: jest.fn(),
    getConnection: jest.fn(async () => mockConnection),
  },
}));

import app from '../../app';
import { db } from '../../ts-common/database';
import * as authAccount from '../../ts-common/auth-account';

const mockedDbQuery = db.query as jest.Mock;
const JWT_SECRET = process.env.JWT_SECRET || 'your-dev-secret';

const authCookie = (id: string | number, role: string) => {
  const token = jwt.sign({ id, type: role, token_version: 0 }, JWT_SECRET, {
    expiresIn: '1h',
  });

  return [`auth_token=${token}`];
};

describe('blog v2 routes', () => {
  beforeEach(() => {
    mockedDbQuery.mockReset();
    mockConnection.query.mockReset();
    mockConnection.beginTransaction.mockReset();
    mockConnection.commit.mockReset();
    mockConnection.rollback.mockReset();
    mockConnection.release.mockReset();
  });

  it('loads blog posts with comments and reaction counts', async () => {
    mockedDbQuery
      .mockResolvedValueOnce([
        [
          {
            id: 5,
            title: 'Test post',
            summary: 'Intro',
            content: 'Body',
            author_id: 1,
            author_name: 'Admin User',
            created_at: '2026-08-23T12:00:00.000Z',
          },
        ],
      ])
      .mockResolvedValueOnce([[{ id: 9, image_url: '/images/blog-1.png', sort_order: 1 }]])
      .mockResolvedValueOnce([[{ id: 11, user_name: 'Jane', comment: 'Nice post', created_at: '2026-08-23T12:05:00.000Z' }]])
      .mockResolvedValueOnce([[{ count: 3 }]])
      .mockResolvedValueOnce([[{ count: 1 }]]);

    const response = await request(app).get('/api/v2/blog/posts');

    const sql = String(mockedDbQuery.mock.calls[0][0]);
    expect(sql).toContain('TRIM(CONCAT');
    expect(sql).toContain('AS author_name');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      title: 'Test post',
      images: [{ id: 9, image_url: '/images/blog-1.png', sort_order: 1 }],
      comments: [{ comment: 'Nice post' }],
      reaction_counts: { likes: 3, dislikes: 1 },
    });
  });

  it('marks recent posts as new for the current user and records view status', async () => {
    const recentCreatedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    mockedDbQuery
      .mockResolvedValueOnce([
        [{ id: 5, title: 'Recent post', summary: 'Intro', content: 'Body', author_id: 1, author_name: 'Admin User', created_at: recentCreatedAt }],
      ])
      .mockResolvedValueOnce([[{ id: 9, image_url: '/images/blog-1.png', sort_order: 1 }]])
      .mockResolvedValueOnce([[{ id: 11, user_name: 'Jane', comment: 'Nice post', created_at: '2026-08-23T12:05:00.000Z' }]])
      .mockResolvedValueOnce([[{ count: 3 }]])
      .mockResolvedValueOnce([[{ count: 1 }]])
      .mockResolvedValueOnce([]);

    const response = await request(app)
      .get('/api/v2/blog/posts')
      .set('Cookie', authCookie(42, 'customer'));

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({
      title: 'Recent post',
      is_new: true,
    });
  });

  it('does not flag posts as new for guests', async () => {
    mockedDbQuery
      .mockResolvedValueOnce([
        [{ id: 5, title: 'Recent post', summary: 'Intro', content: 'Body', author_id: 1, author_name: 'Admin User', created_at: new Date().toISOString() }],
      ])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[{ count: 0 }]])
      .mockResolvedValueOnce([[{ count: 0 }]]);

    const response = await request(app).get('/api/v2/blog/posts');

    expect(response.status).toBe(200);
    expect(response.body.data[0].is_new).toBe(false);
  });

  it('treats a revoked cookie as a guest on the public posts endpoint', async () => {
    const account = jest.spyOn(authAccount, 'getAuthAccount').mockResolvedValueOnce({
      status: 'active', email_verified: true, role_code: 'customer', token_version: 1,
    } as Awaited<ReturnType<typeof authAccount.getAuthAccount>>);
    mockedDbQuery
      .mockResolvedValueOnce([[{ id: 5, title: 'Recent post', created_at: new Date().toISOString() }]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[{ count: 0 }]])
      .mockResolvedValueOnce([[{ count: 0 }]]);
    const response = await request(app).get('/api/v2/blog/posts').set('Cookie', authCookie(42, 'customer'));
    expect(response.status).toBe(200);
    expect(response.body.data[0].is_new).toBe(false);
    expect(mockedDbQuery).toHaveBeenCalledTimes(5);
    account.mockRestore();
  });

  it('records a blog post view for a logged-in user', async () => {
    mockedDbQuery
      .mockResolvedValueOnce([[{ id: 5 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const response = await request(app)
      .post('/api/v2/blog/posts/5/views')
      .set('Cookie', authCookie(12, 'customer'));

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ message: 'Post view recorded' });
    expect(mockedDbQuery.mock.calls[1][1]).toEqual([5, 12]);
  });

  it.each([
    { existing: [], type: 'like', status: 201, operation: 'INSERT', values: [5, 9, 'like'] },
    { existing: [{ id: 21, reaction_type: 'like' }], type: 'dislike', status: 201, operation: 'UPDATE', values: ['dislike', 21] },
    { existing: [{ id: 21, reaction_type: 'like' }], type: 'like', status: 200, operation: null, values: null },
  ])('handles a $type reaction with existing reactions $existing', async ({ existing, type, status, operation, values }) => {
    mockedDbQuery.mockResolvedValueOnce([existing]).mockResolvedValueOnce([{ affectedRows: 1 }]);

    const response = await request(app)
      .post('/api/v2/blog/posts/5/reactions')
      .set('Cookie', authCookie(9, 'customer'))
      .send({ type });

    expect(response.status).toBe(status);
    expect(response.body.reaction).toEqual({ post_id: 5, user_id: 9, type });
    expect(mockedDbQuery.mock.calls[0][1]).toEqual([5, 9]);
    if (operation) {
      expect(mockedDbQuery.mock.calls[1][0]).toContain(operation);
      expect(mockedDbQuery.mock.calls[1][1]).toEqual(values);
    } else {
      expect(mockedDbQuery).toHaveBeenCalledTimes(1);
    }
  });

  it('allows admins to create a blog post', async () => {
    mockedDbQuery
      .mockResolvedValueOnce([{ insertId: 77 }])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[{ id: 77 }]]);

    const response = await request(app)
      .post('/api/v2/blog/posts')
      .set('Cookie', authCookie(1, 'admin'))
      .send({
        title: 'Fresh post',
        summary: 'A short summary',
        content: 'The article body',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      message: 'Blog post created',
      post: { title: 'Fresh post', id: 77 },
    });
  });

  it('allows admins to update a blog post and keep selected existing images', async () => {
    mockConnection.query
      .mockResolvedValueOnce([[{ id: 77 }]])
      .mockResolvedValueOnce([[{ id: 9, image_url: '/images/blog/keep.png' }, { id: 10, image_url: '/images/blog/remove.png' }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const response = await request(app)
      .put('/api/v2/blog/posts/77')
      .set('Cookie', authCookie(1, 'admin'))
      .field('title', 'Corrected title')
      .field('summary', 'Corrected summary')
      .field('content', 'Corrected article body')
      .field('keepImageIds', JSON.stringify([9]));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'Blog post updated' });
    expect(mockConnection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(mockConnection.commit).toHaveBeenCalledTimes(1);
    expect(mockConnection.query.mock.calls[2]).toEqual([
      expect.stringContaining('UPDATE blog_posts_v2'),
      ['Corrected title', 'Corrected summary', 'Corrected article body', null, 77],
    ]);
    expect(mockConnection.query.mock.calls[3][0]).toContain('DELETE FROM blog_post_images_v2');
    expect(mockConnection.query.mock.calls[4]).toEqual([
      expect.stringContaining('INSERT INTO blog_post_images_v2'),
      [77, '/images/blog/keep.png', 1],
    ]);
  });

  it('does not allow customers to update blog posts', async () => {
    const response = await request(app)
      .put('/api/v2/blog/posts/77')
      .set('Cookie', authCookie(9, 'customer'))
      .field('title', 'Not allowed')
      .field('content', 'Not allowed');

    expect(response.status).toBe(403);
    expect(mockConnection.beginTransaction).not.toHaveBeenCalled();
  });

  it('deduplicates inline images and omits markers from the generated summary', async () => {
    const content = 'Opening [[blog-image:0:right]] text [[blog-image:0:left]] after image.';
    mockedDbQuery
      .mockResolvedValueOnce([{ insertId: 78 }])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[{ id: 78 }]]);

    const response = await request(app)
      .post('/api/v2/blog/posts')
      .set('Cookie', authCookie(1, 'admin'))
      .send({
        title: 'Post with inline image',
        content,
      });

    expect(response.status).toBe(201);
    expect(mockedDbQuery.mock.calls[0][1]).toEqual([
      'Post with inline image',
      'Opening text after image.',
      'Opening [[blog-image:0:right]] text  after image.',
      null,
      1,
    ]);
  });

  it('allows authenticated users to add a comment', async () => {
    mockedDbQuery.mockResolvedValueOnce([{ insertId: 21 }]).mockResolvedValueOnce([[]]);

    const response = await request(app)
      .post('/api/v2/blog/posts/5/comments')
      .set('Cookie', authCookie(9, 'customer'))
      .send({
        message: 'I enjoyed this',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      message: 'Comment added',
      comment: { post_id: 5, user_id: 9, comment: 'I enjoyed this' },
    });
    expect(mockedDbQuery.mock.calls[1][1]).toEqual([9, 5]);
  });
});
