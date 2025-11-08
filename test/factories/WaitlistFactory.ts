import { Factory } from 'rosie';
import { faker } from '@faker-js/faker';

const waitlistFactory = Factory.define('waitlist')
  .attr('timestamp', () => faker.date.past())
  .attr('userID', () => faker.datatype.uuid())
  .attr('dropID', () => faker.datatype.uuid())
  .attr('status', () => faker.helpers.arrayElement(['pending', 'claimed', 'completed']))
  .attr('priorityScore', () => faker.datatype.number({ min: 1, max: 100 }));

export default class WaitlistFactory {
  static build(attributes?, options?) {
    return waitlistFactory.build(attributes, options);
  }
}
