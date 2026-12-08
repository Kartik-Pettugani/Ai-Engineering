export const products = [
  { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45000, stock: 8, ram: "8GB" },
  { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55000, stock: 5, ram: "16GB" },
  { id: 3, name: "MacBook Air", category: "laptop", price: 90000, stock: 3, ram: "16GB" },
  { id: 4, name: "Dell Inspiron", category: "laptop", price: 60000, stock: 0, ram: "16GB" },
  { id: 5, name: "Logitech Mouse", category: "accessories", price: 1500, stock: 20 },
  { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3500, stock: 12 },
];

const normalize = value => value.trim().toLowerCase().replace(/\s+/g, " ");
export function searchProduct({ productName }) {
  return products.find(product => normalize(product.name) === normalize(productName)) ?? { found: false, productName };
}
export function filterProducts({ category, maxPrice, minRamGB }) {
  const name = normalize(category);
  const canonical = { laptops: "laptop", accessory: "accessories" }[name] ?? name;
  return products.filter(product => product.category === canonical &&
    (maxPrice === undefined || product.price <= maxPrice) &&
    (minRamGB === undefined || (product.ram && Number.parseInt(product.ram, 10) >= minRamGB)));
}
export function checkStock(input) {
  const product = searchProduct(input);
  return product.found === false ? product : { name: product.name, stock: product.stock, available: product.stock > 0 };
}
export function calculateBundle({ items, budget }) {
  const quantities = new Map();
  for (const { productName, quantity } of items) {
    const product = searchProduct({ productName });
    if (product.found === false) return product;
    quantities.set(product, (quantities.get(product) ?? 0) + quantity);
  }
  const lines = Array.from(quantities, ([p, quantity]) => ({
    name: p.name, quantity, stock: p.stock, subtotal: p.price * quantity,
  }));
  const total = lines.reduce((sum, line) => sum + line.subtotal, 0);
  if (!Number.isSafeInteger(total)) throw new Error("Bundle total exceeds supported precision.");
  return { items: lines, total, available: lines.every(line => line.quantity <= line.stock),
    ...(budget === undefined ? {} : { budget, withinBudget: total <= budget, balance: budget - total }) };
}
