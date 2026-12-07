import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockUpload,
  mockRemoveStorage,
  mockCreateSignedUrl,
  mockInsertSingle,
  mockUpdateSingle,
  mockDeleteEq,
  mockRpc,
} = vi.hoisted(() => ({
  mockUpload: vi.fn(),
  mockRemoveStorage: vi.fn(),
  mockCreateSignedUrl: vi.fn(),
  mockInsertSingle: vi.fn(),
  mockUpdateSingle: vi.fn(),
  mockDeleteEq: vi.fn(),
  mockRpc: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  STORAGE_BUCKET: 'zovi-assets',
  isSupabaseConfigured: true,
  normalizeSupabaseError: (err) => ({ message: err?.message || 'Error', isSchemaMissing: false }),
  supabase: {
    rpc: mockRpc,
    storage: {
      from: () => ({
        upload: mockUpload,
        remove: mockRemoveStorage,
        createSignedUrl: mockCreateSignedUrl,
      }),
    },
    from: () => ({
      insert: (payload) => ({
        select: () => ({
          single: () => mockInsertSingle(payload),
        }),
      }),
      update: (payload) => ({
        eq: () => ({
          select: () => ({
            single: () => mockUpdateSingle(payload),
          }),
        }),
      }),
      delete: () => ({
        eq: (col, val) => mockDeleteEq(col, val),
      }),
    }),
  },
}));

import { categoryService } from '../services/categoryService';

describe('categoryService storage & image lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: 'log-1', error: null });
    mockUpload.mockResolvedValue({ error: null });
    mockRemoveStorage.mockResolvedValue({ error: null });
    mockCreateSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://signed.test/cat.png' }, error: null });
  });

  it('uploads category image to categories/ folder on create and saves image_path', async () => {
    mockInsertSingle.mockImplementation(async (payload) => ({
      data: { id: 'cat-new', ...payload },
      error: null,
    }));

    const file = new File(['abc'], 'watches.png', { type: 'image/png' });
    const created = await categoryService.create(
      { name: 'Watches', slug: 'watches', sort_order: 1 },
      { imageFile: file }
    );

    expect(mockUpload).toHaveBeenCalledTimes(1);
    const [uploadedPath] = mockUpload.mock.calls[0];
    expect(uploadedPath).toMatch(/^categories\/\d+-.*\.png$/);
    expect(created.image_path).toBe(uploadedPath);
    expect(created.image_url).toBeNull();
  });

  it('replaces existing category image and removes previous storage object after update', async () => {
    mockUpdateSingle.mockImplementation(async (payload) => ({
      data: { id: 'cat-1', ...payload },
      error: null,
    }));

    const newFile = new File(['xyz'], 'new-bags.webp', { type: 'image/webp' });
    const updated = await categoryService.update(
      'cat-1',
      { name: 'Bags', slug: 'bags' },
      { imageFile: newFile, removeImage: false, previousImagePath: 'categories/old-bags.png' }
    );

    expect(mockUpload).toHaveBeenCalledTimes(1);
    expect(updated.image_path).toMatch(/^categories\/.*\.webp$/);
    expect(mockRemoveStorage).toHaveBeenCalledWith(['categories/old-bags.png']);
  });

  it('clears image_path and cleans up storage object when removing image', async () => {
    mockUpdateSingle.mockImplementation(async (payload) => ({
      data: { id: 'cat-1', ...payload },
      error: null,
    }));

    const updated = await categoryService.update(
      'cat-1',
      { name: 'Bags', slug: 'bags' },
      { imageFile: null, removeImage: true, previousImagePath: 'categories/old-bags.png' }
    );

    expect(mockUpload).not.toHaveBeenCalled();
    expect(updated.image_path).toBeNull();
    expect(updated.image_url).toBeNull();
    expect(mockRemoveStorage).toHaveBeenCalledWith(['categories/old-bags.png']);
  });

  it('cleans up newly uploaded object if DB create fails', async () => {
    mockInsertSingle.mockResolvedValue({
      data: null,
      error: { message: 'duplicate key value violates unique constraint' },
    });

    const file = new File(['abc'], 'dup.jpg', { type: 'image/jpeg' });
    await expect(
      categoryService.create({ name: 'Fashion', slug: 'fashion' }, { imageFile: file })
    ).rejects.toThrow();

    const [uploadedPath] = mockUpload.mock.calls[0];
    expect(mockRemoveStorage).toHaveBeenCalledWith([uploadedPath]);
  });
});
