import express, { Request, Response } from "express";
import { db } from "../../../../ts-common/database";
import { GetSpecificProductsQuery } from "../../../../ts-common/product-queries";

const router = express.Router();

router.get("/:id", async (req: Request, res: Response) => {  console.log(`GET /api/v2/products/${req.params.id}`);
  const id = String(req.params.id);

  try {
    const { sql, params } = GetSpecificProductsQuery(id);
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error("V2 Product By ID DB Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

export default router;
