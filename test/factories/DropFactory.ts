import { Factory } from 'rosie';
import { faker } from '@faker-js/faker';

const dropFactory = Factory.define('drop')
  .attr('title', () => faker.lorem.word())
  .attr('description', () => faker.lorem.sentence())
  .attr('startAt', () => faker.date.past())
  .attr('claimStartAt', () => faker.date.future())
  .attr('maxClaims', () => faker.datatype.number({ min: 1, max: 100 }))
  .attr('status', () => faker.helpers.arrayElement(['active', 'completed', 'cancelled']));

export default class DropFactory {
  static build(attributes?, options?) {
    return dropFactory.build(attributes, options);
  }
}
