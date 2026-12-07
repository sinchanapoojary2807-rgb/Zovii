import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const {
  mockListAll,
  mockListAttributes,
  mockCreate,
  mockUpdate,
  mockRemove,
  mockUploadAsset,
  mockRemoveAsset,
  mockGetSignedUrl,
} = vi.hoisted(() => ({
  mockListAll: vi.fn(),
  mockListAttributes: vi.fn(),
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
  mockRemove: vi.fn(),
  mockUploadAsset: vi.fn(),
  mockRemoveAsset: vi.fn(),
  mockGetSignedUrl: vi.fn(),
}));

vi.mock('../services/categoryService', async () => {
  const actual = await vi.importActual('../services/categoryService');
  return {
    ...actual,
    categoryService: {
      listAll: mockListAll,
      listAttributes: mockListAttributes,
      create: mockCreate,
      update: mockUpdate,
      remove: mockRemove,
      createAttribute: vi.fn(),
      deleteAttribute: vi.fn(),
    },
  };
});

vi.mock('../services/baseService', async () => {
  const actual = await vi.importActual('../services/baseService');
  return {
    ...actual,
    uploadStorageAsset: mockUploadAsset,
    removeStorageAsset: mockRemoveAsset,
    getSignedAssetUrl: mockGetSignedUrl,
  };
});

import { validateCategoryImageFile } from '../utils/validators';
import { ImageUploadField } from '../components/forms/ImageUploadField';
import { CategoriesPage } from '../features/categories/CategoriesPage';
import { ToastProvider } from '../app/providers/ToastProvider';

describe('Category Image Validation', () => {
  it('accepts JPG, JPEG, PNG, and WEBP within 5 MB', () => {
    expect(validateCategoryImageFile(new File(['a'], 'cat.jpg', { type: 'image/jpeg' }))).toBeNull();
    expect(validateCategoryImageFile(new File(['a'], 'cat.jpeg', { type: 'image/jpeg' }))).toBeNull();
    expect(validateCategoryImageFile(new File(['a'], 'cat.png', { type: 'image/png' }))).toBeNull();
    expect(validateCategoryImageFile(new File(['a'], 'cat.webp', { type: 'image/webp' }))).toBeNull();
  });

  it('rejects unsupported file types and files larger than 5 MB', () => {
    expect(validateCategoryImageFile(new File(['a'], 'cat.svg', { type: 'image/svg+xml' }))).toMatch(
      /JPG, JPEG, PNG, and WEBP/i
    );
    expect(validateCategoryImageFile(new File(['a'], 'cat.avif', { type: 'image/avif' }))).toMatch(
      /JPG, JPEG, PNG, and WEBP/i
    );
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
    expect(validateCategoryImageFile(oversized)).toMatch(/5 MB/i);
  });
});

describe('ImageUploadField', () => {
  beforeEach(() => {
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    global.URL.revokeObjectURL = vi.fn();
  });

  it('supports Browse Files selection, preview, replace, and remove', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onRemove = vi.fn();
    const onErr = vi.fn();

    const { rerender } = render(
      <ImageUploadField
        id="cat-img"
        label="Category Image"
        onSelectFile={onSelect}
        onRemove={onRemove}
        onValidationError={onErr}
      />
    );

    const file = new File(['img'], 'fashion.png', { type: 'image/png' });
    const input = document.getElementById('cat-img');
    await user.upload(input, file);

    expect(onSelect).toHaveBeenCalledWith(file);
    expect(onErr).toHaveBeenCalledWith('');

    rerender(
      <ImageUploadField
        id="cat-img"
        label="Category Image"
        file={file}
        onSelectFile={onSelect}
        onRemove={onRemove}
        onValidationError={onErr}
      />
    );

    expect(screen.getByAltText('fashion.png')).toHaveAttribute('src', 'blob:mock-preview');
    expect(screen.getByRole('button', { name: /Replace Image/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Remove Image/i }));
    expect(onRemove).toHaveBeenCalled();
  });

  it('supports drag-and-drop and reports invalid file validation errors', () => {
    const onSelect = vi.fn();
    const onErr = vi.fn();

    render(
      <ImageUploadField
        id="cat-img"
        label="Category Image"
        onSelectFile={onSelect}
        onRemove={vi.fn()}
        onValidationError={onErr}
      />
    );

    const dropzone = screen.getByTestId('image-dropzone');
    const badFile = new File(['bad'], 'doc.pdf', { type: 'application/pdf' });
    fireEvent.drop(dropzone, { dataTransfer: { files: [badFile] } });

    expect(onSelect).not.toHaveBeenCalled();
    expect(onErr).toHaveBeenCalledWith(expect.stringMatching(/JPG, JPEG, PNG, and WEBP/i));

    const goodFile = new File(['ok'], 'beauty.webp', { type: 'image/webp' });
    fireEvent.drop(dropzone, { dataTransfer: { files: [goodFile] } });
    expect(onSelect).toHaveBeenCalledWith(goodFile);
  });
});

describe('CategoriesPage Image Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-cat-preview');
    global.URL.revokeObjectURL = vi.fn();

    mockListAttributes.mockResolvedValue([]);
    mockListAll.mockResolvedValue([
      {
        id: 'cat-1',
        name: 'Fashion',
        slug: 'fashion',
        parent_id: null,
        sort_order: 1,
        is_active: true,
        image_path: 'categories/fashion.png',
        image_signed_url: 'https://signed.example/fashion.png',
      },
      {
        id: 'cat-2',
        name: 'Electronics',
        slug: 'electronics',
        parent_id: null,
        sort_order: 2,
        is_active: true,
        image_path: null,
        image_signed_url: '',
      },
    ]);
    mockCreate.mockResolvedValue({ id: 'cat-3', name: 'Footwear' });
    mockUpdate.mockResolvedValue({ id: 'cat-1', name: 'Fashion' });
  });

  it('displays category thumbnails, placeholder, and falls back gracefully on broken image', async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <CategoriesPage />
        </ToastProvider>
      </MemoryRouter>
    );

    const thumbs = await screen.findAllByAltText('Fashion');
    expect(thumbs[0]).toHaveAttribute('src', 'https://signed.example/fashion.png');
    expect(screen.getAllByLabelText('Electronics image placeholder').length).toBeGreaterThan(0);

    // Simulate failed image URL on both desktop and mobile views
    thumbs.forEach((img) => fireEvent.error(img));
    await waitFor(() => {
      expect(screen.getAllByLabelText('Fashion image placeholder').length).toBeGreaterThan(0);
    });
  });

  it('positions Category Image between Sort Order and Description and submits uploaded file on create', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ToastProvider>
          <CategoriesPage />
        </ToastProvider>
      </MemoryRouter>
    );

    await screen.findAllByAltText('Fashion');
    await user.click(screen.getByRole('button', { name: /New Category/i }));

    const sortInput = screen.getByLabelText(/Sort Order/i);
    const imageInput = document.getElementById('cat-image');
    const descInput = screen.getByLabelText(/Description/i);

    // Verify DOM order: Sort Order -> Category Image -> Description
    expect(
      sortInput.compareDocumentPosition(imageInput) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      imageInput.compareDocumentPosition(descInput) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    await user.type(screen.getByLabelText(/^Name/i), 'Footwear');
    const file = new File(['shoe'], 'footwear.jpg', { type: 'image/jpeg' });
    await user.upload(imageInput, file);

    await user.click(screen.getByRole('button', { name: /Save Category/i }));

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Footwear', slug: 'footwear' }),
        { imageFile: file }
      );
    });
  });

  it('supports replacing and removing category images during edit', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ToastProvider>
          <CategoriesPage />
        </ToastProvider>
      </MemoryRouter>
    );

    await screen.findAllByAltText('Fashion');
    await user.click(screen.getAllByRole('button', { name: 'Edit Fashion' })[0]);

    // Existing image preview shows Replace & Remove controls
    expect(screen.getByRole('button', { name: /Replace Image/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Remove Image/i }));
    await user.click(screen.getByRole('button', { name: /Save Category/i }));

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith(
        'cat-1',
        expect.objectContaining({ name: 'Fashion' }),
        {
          imageFile: null,
          removeImage: true,
          previousImagePath: 'categories/fashion.png',
        }
      );
    });
  });
});
