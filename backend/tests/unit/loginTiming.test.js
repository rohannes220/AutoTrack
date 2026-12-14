import { jest } from '@jest/globals';

// Login must do the same bcrypt work whether or not the email exists, so response time
// does not reveal which emails have accounts (follow-up logged in the US-02 session).
const compare = jest.fn();
const findOne = jest.fn();

jest.unstable_mockModule('bcrypt', () => ({
  default: { compare, hash: jest.requireActual('bcrypt').hash },
}));
const model = () => ({ findOne: (...args) => ({ select: () => findOne(...args) }) });
jest.unstable_mockModule('../../src/models/Customer.js', () => ({ Customer: model() }));
jest.unstable_mockModule('../../src/models/Mechanic.js', () => ({ Mechanic: model() }));

const { loginCustomer, loginMechanic } = await import('../../src/services/authService.js');

beforeEach(() => {
  compare.mockReset().mockResolvedValue(false);
  findOne.mockReset();
});

describe.each([
  ['loginCustomer', loginCustomer],
  ['loginMechanic', loginMechanic],
])('%s timing', (_name, login) => {
  it('still runs one bcrypt comparison when the email is unknown', async () => {
    findOne.mockResolvedValue(null);

    await expect(login({ email: 'nobody@x.y', password: 'guess-123' })).rejects.toMatchObject({
      statusCode: 401,
    });

    expect(compare).toHaveBeenCalledTimes(1);
    const [password, hash] = compare.mock.calls[0];
    expect(password).toBe('guess-123');
    expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  it('runs exactly one comparison against the real hash for a known email', async () => {
    findOne.mockResolvedValue({ _id: 'abc', role: 'customer', passwordHash: '$2b$04$realhash' });

    await expect(login({ email: 'known@x.y', password: 'wrong-123' })).rejects.toMatchObject({
      statusCode: 401,
    });

    expect(compare).toHaveBeenCalledTimes(1);
    expect(compare).toHaveBeenCalledWith('wrong-123', '$2b$04$realhash');
  });

  it('gives the same error for an unknown email and a wrong password', async () => {
    findOne.mockResolvedValueOnce(null);
    const unknown = await login({ email: 'a@x.y', password: 'p-123456' }).catch((e) => e);
    findOne.mockResolvedValueOnce({ _id: 'abc', role: 'x', passwordHash: '$2b$04$h' });
    const wrong = await login({ email: 'b@x.y', password: 'p-123456' }).catch((e) => e);

    expect(unknown.message).toBe(wrong.message);
    expect(unknown.statusCode).toBe(wrong.statusCode);
  });
});
