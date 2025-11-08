import { Factory } from 'rosie';
import { faker } from '@faker-js/faker';

const claimDataFactory = Factory.define('claimData')
  .attr('id', () => faker.datatype.uuid())
  .attr('waitListID', () => faker.datatype.uuid())
  .attr('timestamp', () => faker.date.past())
  .attr('userID', () => faker.datatype.uuid())
  .attr('dropID', () => faker.datatype.uuid())
  .attr('claimCode', () => faker.datatype.string(6))
  .attr('priorityScore', () => faker.datatype.number({ min: 1, max: 100 }));

export default class ClaimDataFactory {
  static build(attributes?, options?) {
    return claimDataFactory.build(attributes, options);
  }
}
