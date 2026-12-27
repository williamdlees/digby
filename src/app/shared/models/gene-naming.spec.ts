import { ascDisplayName, familyOf, isCombinedCall, nameDifferences, segmentLabel, segmentOf, segmentsIn, shortenAlleleName, shortenAlleleNames } from './gene-naming';

describe('gene naming', () => {
  it('groups genes into ordered segments and families', () => {
    expect(segmentOf('IGHV1-2')).toBe('V');
    expect(segmentOf('unknown')).toBe('?');
    expect(familyOf('IGHV1-2')).toBe('IGHV1');
    expect(familyOf('unknown')).toBe('unknown');
    expect(segmentsIn(['IGHJ1', 'IGHV1-2', 'IGHV1-3', 'unknown']))
      .toEqual([{ code: 'V', count: 2 }, { code: 'J', count: 1 }, { code: '?', count: 1 }]);
    expect(segmentLabel('?')).toBe('Other');
  });

  it('shortens allele names consistently and distinguishes duplicates', () => {
    expect(nameDifferences('IGHV1-69*01')).toBe(0);
    expect(nameDifferences('IGHV1-69*01_a_b_c')).toBe(3);
    const name = 'IGHV1-69*01_12345_67890_12345_67890';
    const short = shortenAlleleName(name);
    expect(short).toMatch(/^IGHV1-69\*01\+4~[a-z0-9]{3}$/);
    expect(shortenAlleleName(name)).toBe(short);
    expect([...shortenAlleleNames([name, name]).values()]).toEqual([`${short}#2`]);
    expect(shortenAlleleName('abc', 10)).toBe('abc');
    expect(shortenAlleleName('abcdefghijk', 5)).toBe('abcd~');
  });

  it('adds the locus only when the ASC does not already have it', () => {
    expect(ascDisplayName('IGH', 'V1-2')).toBe('IGHV1-2');
    expect(ascDisplayName('IGH', 'ighv1-2')).toBe('ighv1-2');
    expect(ascDisplayName(undefined, 'V1-2')).toBe('V1-2');
    expect(ascDisplayName('IGH', undefined)).toBe('');
  });

  describe('combined call detection', () => {
    it('recognises plain allele-number combinations', () => {
      for (const name of [
        'IGHV1-69*01_12_13', 'IGHV1-69*06_14', 'TRBV20-1*04_06',
        'IGHV7-4-1*03_11', 'IGKV3-11*02_03',
      ]) {
        expect(isCombinedCall(name)).toBe(true);
      }
    });

    it('recognises combinations carrying a mutation suffix', () => {
      for (const name of [
        'IGHV1-69*06_14_g163a',  // the regression: a suffix must not disqualify the call
        'IGHV1-69*01_12_13_c26t', // mutation on the last allele
        'IGHV1-69*07_08_a53g',  // a different mutation letter and position
        'TRAV12-1*04_06_g12',   // shorter suffix numbers
        'IGKV2-28*12_14_a90t',  // combination of two alleles with a mutation suffix
      ]) {
        expect(isCombinedCall(name)).toBe(true);
      }
    });

    it('rejects novel alleles: a single allele number plus a mutation, no combination', () => {
      for (const name of [
        'IGKV1-12*01_a235g', 'IGHV1-69*01_c26t', 'IGHV1-69*06_g163a', 'IGHV3-5*03_d4t',
      ]) {
        expect(isCombinedCall(name)).toBe(false);
      }
    });

    it('rejects genomic hash names, whose suffix groups are four characters long', () => {
      for (const name of ['IGKV1-12*01_0756', 'IGHV3-23*12_3456', 'IGHV2-5*04_8901']) {
        expect(isCombinedCall(name)).toBe(false);
      }
    });

    it('rejects plain alleles and names with no allele numbers after the star', () => {
      for (const name of [
        'IGHV1-69*01', 'IGHV2-5*07', 'TRBV20-1*04',  // single alleles
        'IGHD3-3*Del', 'IGKV1-39*', '',               // no allele numbers at all
      ]) {
        expect(isCombinedCall(name)).toBe(false);
      }
    });

    it('rejects malformed names around the star', () => {
      for (const name of ['IGHV1-69*01_12_', 'IGHV1-69*', 'IGHV1-69*_01']) {
        expect(isCombinedCall(name)).toBe(false);
      }
    });

    it('treats a null or undefined allele as not combined', () => {
      expect(isCombinedCall(undefined as unknown as string)).toBe(false);
    });
  });
});
