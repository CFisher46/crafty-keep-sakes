import { RowDataPacket } from 'mysql2';
import { db } from '../../../../ts-common/database';
import { slugify } from '../../../../ts-common/validators';
import {
  UPSERT_CATEGORY_QUERY,
  SELECT_CATEGORY_ID_BY_SLUG_QUERY,
  INSERT_PRODUCT_CATEGORY_LINK_QUERY,
  DELETE_PRODUCT_CATEGORY_LINKS_QUERY,
} from './sql';

export const findOrCreateCategories = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  categoryNames: string[]
): Promise<number[]> => {
  const categoryIds: number[] = [];

  for (const categoryName of categoryNames) {
    const slug = slugify(categoryName) || 'uncategorized';

    await connection.query(UPSERT_CATEGORY_QUERY, [categoryName, slug]);

    const [categoryRows] = await connection.query<RowDataPacket[]>(
      SELECT_CATEGORY_ID_BY_SLUG_QUERY,
      [slug]
    );

    const categoryId = categoryRows[0]?.id;
    if (!categoryId) {
      throw new Error('Failed to resolve category id');
    }

    categoryIds.push(Number(categoryId));
  }

  return categoryIds;
};

export const linkCategories = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  productId: number,
  categoryIds: number[]
): Promise<void> => {
  for (const categoryId of categoryIds) {
    await connection.query(INSERT_PRODUCT_CATEGORY_LINK_QUERY, [productId, categoryId]);
  }
};

export const unlinkCategories = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  productId: number
): Promise<void> => {
  await connection.query(DELETE_PRODUCT_CATEGORY_LINKS_QUERY, [productId]);
};
