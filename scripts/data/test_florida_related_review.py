import unittest
from unittest.mock import patch
import florida_related_review as review


class RelatedRecordsTest(unittest.TestCase):
    def test_retained_links_have_no_write_or_navigation_fields(self):
        result=review.review()
        self.assertEqual(len(result),3)
        self.assertEqual(sorted(len(r['keys']) for r in result),[2,2,4])
        self.assertEqual(len(set(k for r in result for k in r['keys'])),8)
        for row in result:
            self.assertEqual(set(row),{'keys','name','license','npi','reason','date'})
        self.assertEqual(sum('Directions remain withheld' in r['reason'] for r in result),2)

    def test_refuse_different_source_edition(self):
        with patch.object(review,'edition',return_value='different'):
            self.assertEqual(review.build_projection(),[])
            with self.assertRaises(ValueError):
                review.review()

    def test_normalization(self):
        self.assertEqual(review.phone('+1 (321) 555-0100'),'3215550100')
        self.assertEqual(review.phone('555-0100'),'')
        self.assertEqual(review.street('127 Northwest Example Drive'),review.street('127 NW Example Dr'))
        self.assertNotEqual(review.street('127 Test Ln'),review.street('127 Test Ln Suite A'))
