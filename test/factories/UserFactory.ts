import { Factory } from 'rosie';
import { faker } from '@faker-js/faker';

const userFactory = Factory.define('user')
  .attr('name', () => faker.name.firstName())
  .attr('surname', () => faker.name.lastName().toUpperCase())
  .attr('email', () => faker.internet.email().toLowerCase())
  .attr('password', () => faker.internet.password() + 'Testing123!')
  .attr('role', 'A')
  .attr('status', 'A')
  .attr('locale', 'tr_TR');

const registerUserFactory = Factory.define('user')
  .attr('name', () => faker.name.firstName())
  .attr('surname', () => faker.name.lastName())
  .attr('email', () => faker.internet.email().toLowerCase())
  .attr('password', () => faker.internet.password() + 'Testing123!')
  .attr('acceptEula', true)
  .attr('locale', 'tr_TR')
  .attr('captcha', 'testing');

export default class UserFactory {
  static build(attributes?, options?) {
    return userFactory.build(attributes, options);
  }

  static buildRegisterUser(attributes?, options?) {
    return registerUserFactory.build(attributes, options);
  }
}
