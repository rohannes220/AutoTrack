import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from '../services/customerService.js';

export async function create(req, res) {
  const customer = await createCustomer(req.body);
  res.status(201).json({ customer });
}

export async function list(req, res) {
  const customers = await listCustomers(req.query);
  res.json({ customers });
}

export async function show(req, res) {
  const { customer, vehicles } = await getCustomer(req.params.customerId);
  res.json({ customer, vehicles });
}

export async function update(req, res) {
  const customer = await updateCustomer(req.params.customerId, req.body);
  res.json({ customer });
}

export async function remove(req, res) {
  await deleteCustomer(req.params.customerId);
  res.status(204).end();
}
