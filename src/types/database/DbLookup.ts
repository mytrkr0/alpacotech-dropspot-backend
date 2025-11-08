
export default interface DbLookup {
  aggregation: any[];
  localField: string;
  foreignField: string;
  asField: string;
  objectIDFields?: string[];
  projectFields?: string[];
  count?: boolean;
  oneToOneCardinality?: boolean;
  oneToOneCardinalityNotNull?: boolean;
  pipelineMatch?: any;
}
