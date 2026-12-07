import type { DXFParserSnippet } from '../shared/parserGenerator.ts'

/**
 * 71 / 72 mean different things in the AcDbText group and in the attribute
 * group (AcDbAttribute / AcDbAttributeDefinition, after the lock position
 * flag 280):
 * - AcDbText: 71 = text generation flag, 72 = horizontal justification.
 * - attribute group: 71 = attribute type (1 = single line, 2 = multiline
 *   ATTRIB, 4 = multiline ATTDEF; seen in every attribute of the test
 *   drawings), 72 = undocumented, kept raw as `unknown72`.
 * Before this, an attribute-group 71 went into the generation flag when
 * AcDbText had no 71 (single-line attributes got 1, multiline ATTDEF 4 =
 * "upside down").
 */
export function createAttributeGroupSnippets(options: {
  attributeSubclass: string
  generationFlagName: string
  horizontalJustificationName: string
  /** ATTRIB kept the attribute-group 71 in this field before; keep it */
  legacy71Name?: string
  /** ATTRIB kept the attribute-group 72 in this field before; keep it */
  legacy72Name?: string
}): DXFParserSnippet[] {
  const {
    attributeSubclass,
    generationFlagName,
    horizontalJustificationName,
    legacy71Name,
    legacy72Name,
  } = options
  const inAttributeGroup = (entity: any) => entity.subclassMarker === attributeSubclass
  return [
    {
      code: 71,
      isMultiple: true,
      parser(curr, _, entity) {
        if (inAttributeGroup(entity)) {
          entity.attributeType ??= curr.value
          if (legacy71Name) entity[legacy71Name] ??= curr.value
        } else {
          entity[generationFlagName] ??= curr.value
        }
      },
    },
    {
      code: 72,
      isMultiple: true,
      parser(curr, _, entity) {
        if (inAttributeGroup(entity)) {
          entity.unknown72 ??= curr.value
          if (legacy72Name) entity[legacy72Name] ??= curr.value
        }
        // same as before: the first 72 of the record
        entity[horizontalJustificationName] ??= curr.value
      },
    },
  ]
}
