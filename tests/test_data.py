"""데이터 무결성 테스트: python -m unittest discover tests"""
import json, os, re, subprocess, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class DataTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        r = subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'build.py')], capture_output=True, text=True, encoding='utf-8', env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
        cls.build_out = r.stdout + r.stderr
        cls.rc = r.returncode
        cls.db = json.load(open(os.path.join(ROOT, 'data', 'db.json'), encoding='utf-8'))

    def test_build_passes(self):
        self.assertEqual(self.rc, 0, self.build_out)

    def test_unique_ids(self):
        for k in ('products', 'studies', 'regulatory', 'journals'):
            ids = [x['id'] for x in self.db[k]]
            self.assertEqual(len(ids), len(set(ids)), k)

    def test_references_resolve(self):
        P = {p['id'] for p in self.db['products']}
        J = {j['id'] for j in self.db['journals']}
        for s in self.db['studies']:
            for pl in s.get('products', []):
                self.assertIn(pl['id'], P, s['id'])
            if s.get('journal'):
                self.assertIn(s['journal'], J, s['id'])
        for r in self.db['regulatory']:
            self.assertIn(r['product'], P, r['id'])

    def test_fda_numbers_format(self):
        for r in self.db['regulatory']:
            if r['authority'] == 'FDA':
                self.assertRegex(r['id'], r'^K\d{6}$')

    def test_partial_dates_not_padded(self):
        for r in self.db['regulatory']:
            if r.get('date'):
                self.assertRegex(r['date'], r'^\d{4}(-\d{2}(-\d{2})?)?$', r['id'])

    def test_imported_are_unrated(self):
        for s in self.db['studies']:
            if s.get('imported'):
                self.assertEqual(s['grade'], '미평가', s['id'])

    def test_curated_have_identifier(self):
        for s in self.db['studies']:
            if s['id'].startswith('S'):
                self.assertTrue(s.get('pmid') or s.get('doi'), s['id'])

    def test_product_grade_ignores_unconfirmed(self):
        S = {s['id']: s for s in self.db['studies']}
        for p in self.db['products']:
            m = re.match(r'^(\S+) —', p['evidence']['basis'])
            if m:
                s = S[m.group(1)]
                link = next(x['linkage'] for x in s['products'] if x['id'] == p['id'])
                self.assertNotEqual(link, 'unconfirmed', p['id'])
                self.assertEqual(s['grade'], p['evidence']['level'])

    def test_jif_has_source(self):
        for j in self.db['journals']:
            if j.get('jif_2024') is not None or j.get('jif_2025') is not None:
                self.assertTrue(j.get('jif_source'), j['id'])

    def test_no_secrets_or_personal_data(self):
        txt = open(os.path.join(ROOT, 'data', 'db.json'), encoding='utf-8').read()
        self.assertIsNone(re.search(r'(?i)(api[_-]?key|secret|password)\s*[:=]', txt))
        self.assertIsNone(re.search(r'[\w.+-]+@(gmail|outlook|naver|hotmail)\.', txt))


if __name__ == '__main__':
    unittest.main()
