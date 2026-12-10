import { createCustomer, listCustomers } from '../services/customerService.js';

export async function create(req, res) {
  const customer = await createCustomer(req.body);
  res.status(201).json({ customer });
}

export async function list(req, res) {
  const customers = await listCustomers();
  res.json({ customers });
}
