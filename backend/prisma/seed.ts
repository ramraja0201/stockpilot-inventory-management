import { PrismaClient, MemberRole, PaymentMethod, TransactionType, NotificationType, StockAlertState } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding StockPilot database...');

  const adminPasswordHash = await bcrypt.hash('Admin@12345', 12);
  const staffPasswordHash = await bcrypt.hash('Staff@12345', 12);

  // Idempotent Business
  const business = await prisma.business.upsert({
    where: { slug: 'stockpilot-demo-mart' },
    update: {},
    create: {
      name: 'StockPilot Demo Mart',
      slug: 'stockpilot-demo-mart',
      currency: 'USD',
      taxRate: 8.0,
      address: '420 Market Street, Suite 200, San Francisco, CA 94105',
      phone: '+1 (415) 555-0199',
      email: 'ops@stockpilot-demo.com',
      defaultSafetyStock: 5,
      defaultLeadTimeDays: 7,
      invoicePrefix: 'SP',
    },
  });

  // Admin & Staff Users
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@stockpilot.demo' },
    update: {},
    create: {
      name: 'Alex Morgan',
      email: 'admin@stockpilot.demo',
      passwordHash: adminPasswordHash,
    },
  });

  const staffUser = await prisma.user.upsert({
    where: { email: 'staff@stockpilot.demo' },
    update: {},
    create: {
      name: 'Maya Patel',
      email: 'staff@stockpilot.demo',
      passwordHash: staffPasswordHash,
    },
  });

  await prisma.businessMember.upsert({
    where: { userId_businessId: { userId: adminUser.id, businessId: business.id } },
    update: { role: MemberRole.ADMIN, isActive: true },
    create: { userId: adminUser.id, businessId: business.id, role: MemberRole.ADMIN },
  });

  await prisma.businessMember.upsert({
    where: { userId_businessId: { userId: staffUser.id, businessId: business.id } },
    update: { role: MemberRole.STAFF, isActive: true },
    create: { userId: staffUser.id, businessId: business.id, role: MemberRole.STAFF },
  });

  // Categories
  const categoryData = [
    { name: 'Beverages', description: 'Coffee, tea, bottled drinks, and juices', color: '#2563EB' },
    { name: 'Snacks & Pantry', description: 'Dry goods, nuts, bars, and staples', color: '#0D9488' },
    { name: 'Personal Care', description: 'Soaps, skincare, and daily essentials', color: '#7C3AED' },
    { name: 'Electronics', description: 'Chargers, cables, and small accessories', color: '#EA580C' },
    { name: 'Household', description: 'Cleaning supplies and paper goods', color: '#475569' },
  ];

  const categories: Record<string, string> = {};
  for (const cat of categoryData) {
    const record = await prisma.category.upsert({
      where: { businessId_name: { businessId: business.id, name: cat.name } },
      update: {},
      create: { ...cat, businessId: business.id },
    });
    categories[cat.name] = record.id;
  }

  // Suppliers
  const existingSuppliers = await prisma.supplier.findMany({ where: { businessId: business.id } });
  const supplierMap: Record<string, string> = {};
  if (existingSuppliers.length === 0) {
    const suppliersToCreate = [
      {
        name: 'Pacific Coast Distributors',
        contactPerson: 'Daniel Kim',
        email: 'orders@pacificcoastdist.example',
        phone: '+1 (415) 555-0124',
        address: '88 Harbor Blvd, Oakland, CA',
        notes: 'Primary beverage and pantry supplier. Net 30 terms.',
        leadTimeDays: 5,
      },
      {
        name: 'Summit Wholesale Supply',
        contactPerson: 'Rachel Brooks',
        email: 'sales@summitwholesale.example',
        phone: '+1 (510) 555-0182',
        address: '1400 Commerce Way, San Jose, CA',
        notes: 'Household and personal care bulk distributor.',
        leadTimeDays: 7,
      },
      {
        name: 'NovaTech Accessories Ltd.',
        contactPerson: 'Liam Chen',
        email: 'supply@novatechacc.example',
        phone: '+1 (650) 555-0148',
        address: '215 Innovation Park, Fremont, CA',
        notes: 'Electronics accessories. Minimum order 20 units per SKU.',
        leadTimeDays: 10,
      },
    ];
    for (const sup of suppliersToCreate) {
      const created = await prisma.supplier.create({ data: { ...sup, businessId: business.id } });
      supplierMap[sup.name] = created.id;
    }
  } else {
    for (const s of existingSuppliers) supplierMap[s.name] = s.id;
  }

  // Products + Inventory
  const productSeeds = [
    { name: 'Organic Arabica Coffee Beans 1kg', sku: 'BEV-1001', barcode: '8901001001001', category: 'Beverages', supplier: 'Pacific Coast Distributors', purchasePrice: 12.5, sellingPrice: 22.0, qty: 48, min: 15, safety: 8, unit: 'bag' },
    { name: 'Cold Brew Concentrate 750ml', sku: 'BEV-1002', barcode: '8901001001002', category: 'Beverages', supplier: 'Pacific Coast Distributors', purchasePrice: 4.8, sellingPrice: 9.5, qty: 9, min: 12, safety: 6, unit: 'bottle' },
    { name: 'Sparkling Mineral Water (12-Pack)', sku: 'BEV-1003', barcode: '8901001001003', category: 'Beverages', supplier: 'Pacific Coast Distributors', purchasePrice: 6.2, sellingPrice: 11.99, qty: 62, min: 18, safety: 10, unit: 'pack' },
    { name: 'Roasted Almonds Sea Salt 400g', sku: 'SNK-2001', barcode: '8901001002001', category: 'Snacks & Pantry', supplier: 'Pacific Coast Distributors', purchasePrice: 5.4, sellingPrice: 10.5, qty: 34, min: 10, safety: 5, unit: 'jar' },
    { name: 'Dark Chocolate Oat Bars (Box of 12)', sku: 'SNK-2002', barcode: '8901001002002', category: 'Snacks & Pantry', supplier: 'Pacific Coast Distributors', purchasePrice: 9.0, sellingPrice: 16.5, qty: 6, min: 15, safety: 6, unit: 'box' },
    { name: 'Extra Virgin Olive Oil 500ml', sku: 'SNK-2003', barcode: '8901001002003', category: 'Snacks & Pantry', supplier: 'Pacific Coast Distributors', purchasePrice: 8.5, sellingPrice: 15.99, qty: 27, min: 10, safety: 4, unit: 'bottle' },
    { name: 'Botanical Hand Wash 500ml', sku: 'PER-3001', barcode: '8901001003001', category: 'Personal Care', supplier: 'Summit Wholesale Supply', purchasePrice: 3.6, sellingPrice: 7.5, qty: 41, min: 12, safety: 6, unit: 'bottle' },
    { name: 'Hydrating Lip Balm Duo', sku: 'PER-3002', barcode: '8901001003002', category: 'Personal Care', supplier: 'Summit Wholesale Supply', purchasePrice: 2.1, sellingPrice: 5.99, qty: 0, min: 15, safety: 8, unit: 'pack' },
    { name: 'USB-C Fast Charging Cable 2m', sku: 'ELC-4001', barcode: '8901001004001', category: 'Electronics', supplier: 'NovaTech Accessories Ltd.', purchasePrice: 4.2, sellingPrice: 14.99, qty: 5, min: 12, safety: 5, unit: 'pcs' },
    { name: '65W GaN Dual-Port Charger', sku: 'ELC-4002', barcode: '8901001004002', category: 'Electronics', supplier: 'NovaTech Accessories Ltd.', purchasePrice: 18.0, sellingPrice: 39.0, qty: 19, min: 8, safety: 4, unit: 'pcs' },
    { name: 'Recycled Paper Towels (6-Roll)', sku: 'HSH-5001', barcode: '8901001005001', category: 'Household', supplier: 'Summit Wholesale Supply', purchasePrice: 5.8, sellingPrice: 11.49, qty: 32, min: 10, safety: 5, unit: 'pack' },
    { name: 'Multi-Surface Eco Spray 750ml', sku: 'HSH-5002', barcode: '8901001005002', category: 'Household', supplier: 'Summit Wholesale Supply', purchasePrice: 3.2, sellingPrice: 6.99, qty: 0, min: 10, safety: 5, unit: 'bottle' },
  ];

  const productRecords: Array<{ id: string; sku: string; name: string; sellingPrice: number; purchasePrice: number }> = [];
  let createdNewProducts = false;

  for (const p of productSeeds) {
    const existing = await prisma.product.findUnique({
      where: { businessId_sku: { businessId: business.id, sku: p.sku } },
    });
    if (existing) {
      productRecords.push({
        id: existing.id,
        sku: existing.sku,
        name: existing.name,
        sellingPrice: Number(existing.sellingPrice),
        purchasePrice: Number(existing.purchasePrice),
      });
      continue;
    }

    createdNewProducts = true;
    const alertState: StockAlertState =
      p.qty === 0 ? StockAlertState.OUT : p.qty <= p.min ? StockAlertState.LOW : StockAlertState.OK;

    const product = await prisma.product.create({
      data: {
        businessId: business.id,
        categoryId: categories[p.category],
        supplierId: supplierMap[p.supplier] ?? null,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        description: `${p.name} stocked under ${p.category}.`,
        purchasePrice: p.purchasePrice,
        sellingPrice: p.sellingPrice,
        minStockThreshold: p.min,
        safetyStock: p.safety,
        unit: p.unit,
        inventory: {
          create: {
            businessId: business.id,
            quantity: p.qty,
            lastAlertState: alertState,
          },
        },
        stockTransactions: {
          create: {
            businessId: business.id,
            supplierId: supplierMap[p.supplier] ?? null,
            userId: adminUser.id,
            type: TransactionType.INITIAL,
            quantityChange: p.qty,
            quantityBefore: 0,
            quantityAfter: p.qty,
            unitCost: p.purchasePrice,
            referenceNumber: `INIT-${p.sku}`,
            reason: 'Opening inventory balance',
          },
        },
      },
    });

    productRecords.push({
      id: product.id,
      sku: product.sku,
      name: product.name,
      sellingPrice: Number(product.sellingPrice),
      purchasePrice: Number(product.purchasePrice),
    });

    if (alertState === StockAlertState.OUT) {
      await prisma.notification.create({
        data: {
          businessId: business.id,
          productId: product.id,
          type: NotificationType.OUT_OF_STOCK,
          title: `Out of Stock: ${product.name}`,
          message: `${product.name} (${product.sku}) has 0 ${p.unit} remaining. Immediate reorder recommended.`,
        },
      });
    } else if (alertState === StockAlertState.LOW) {
      await prisma.notification.create({
        data: {
          businessId: business.id,
          productId: product.id,
          type: NotificationType.LOW_STOCK,
          title: `Low Stock: ${product.name}`,
          message: `${product.name} (${product.sku}) is at ${p.qty} ${p.unit} (minimum threshold: ${p.min}).`,
        },
      });
    }
  }

  // Historical Sales over past 14 days (only if no sales exist yet)
  const existingSalesCount = await prisma.sale.count({ where: { businessId: business.id } });
  if (existingSalesCount === 0 && createdNewProducts) {
    const bySku = new Map(productRecords.map((p) => [p.sku, p]));
    const sampleSales = [
      { daysAgo: 12, inv: 'SP-2026-1001', method: PaymentMethod.CARD, customer: 'Jordan Hayes', lines: [['BEV-1001', 3], ['SNK-2001', 2]] as const },
      { daysAgo: 10, inv: 'SP-2026-1002', method: PaymentMethod.UPI, customer: 'Priya Sharma', lines: [['BEV-1002', 4], ['SNK-2002', 3]] as const },
      { daysAgo: 8, inv: 'SP-2026-1003', method: PaymentMethod.CASH, customer: 'Walk-in Customer', lines: [['ELC-4001', 5], ['BEV-1003', 2]] as const },
      { daysAgo: 6, inv: 'SP-2026-1004', method: PaymentMethod.CARD, customer: 'Elena Rostova', lines: [['ELC-4002', 2], ['PER-3001', 4]] as const },
      { daysAgo: 4, inv: 'SP-2026-1005', method: PaymentMethod.BANK_TRANSFER, customer: 'Harbor Cafe LLC', lines: [['BEV-1001', 5], ['BEV-1002', 6], ['HSH-5001', 4]] as const },
      { daysAgo: 2, inv: 'SP-2026-1006', method: PaymentMethod.CARD, customer: 'Noah Brooks', lines: [['SNK-2003', 3], ['SNK-2002', 4], ['ELC-4001', 3]] as const },
      { daysAgo: 1, inv: 'SP-2026-1007', method: PaymentMethod.UPI, customer: 'Sora Takahashi', lines: [['BEV-1003', 4], ['PER-3001', 2], ['SNK-2001', 3]] as const },
      { daysAgo: 0, inv: 'SP-2026-1008', method: PaymentMethod.CARD, customer: 'Camila Diaz', lines: [['BEV-1001', 2], ['ELC-4002', 1], ['HSH-5001', 2]] as const },
    ];

    for (const s of sampleSales) {
      const createdAt = new Date(Date.now() - s.daysAgo * 24 * 60 * 60 * 1000);
      let subtotal = 0;
      const itemsData = s.lines.map(([sku, qty]) => {
        const prod = bySku.get(sku)!;
        const lineTotal = prod.sellingPrice * qty;
        subtotal += lineTotal;
        return {
          productId: prod.id,
          productNameSnapshot: prod.name,
          skuSnapshot: prod.sku,
          quantity: qty,
          unitPrice: prod.sellingPrice,
          unitCost: prod.purchasePrice,
          lineTotal,
        };
      });
      const taxAmount = Number((subtotal * 0.08).toFixed(2));
      const totalAmount = Number((subtotal + taxAmount).toFixed(2));

      const sale = await prisma.sale.create({
        data: {
          businessId: business.id,
          invoiceNumber: s.inv,
          userId: s.daysAgo % 2 === 0 ? adminUser.id : staffUser.id,
          customerName: s.customer,
          subtotal,
          taxAmount,
          totalAmount,
          paymentMethod: s.method,
          createdAt,
          items: { create: itemsData },
        },
      });

      // Record historical sale transactions without altering seeded ending stock balances
      for (const item of itemsData) {
        const invRow = await prisma.inventory.findUnique({ where: { productId: item.productId } });
        const after = invRow?.quantity ?? 0;
        await prisma.stockTransaction.create({
          data: {
            businessId: business.id,
            productId: item.productId,
            userId: sale.userId,
            saleId: sale.id,
            type: TransactionType.SALE,
            quantityChange: -item.quantity,
            quantityBefore: after + item.quantity,
            quantityAfter: after,
            referenceNumber: sale.invoiceNumber,
            reason: 'Customer sale',
            createdAt,
          },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        businessId: business.id,
        userId: adminUser.id,
        action: 'SEED_DATABASE',
        entityType: 'Business',
        entityId: business.id,
        details: { message: 'Initial demo catalog and historical sales seeded' },
      },
    });
  }

  console.log('Seed complete.');
  console.log('Demo Admin: admin@stockpilot.demo / Admin@12345');
  console.log('Demo Staff: staff@stockpilot.demo / Staff@12345');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
