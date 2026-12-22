// Facts about the public slide library: where each slide comes from (shown under its name), and where
// slides that were moved now live, so old ?open= links, share links and saved annotations still find them.

export interface SlideSource { text: string; url: string }

const tcga = (caseId: string, fileId: string): SlideSource => ({
  text: `TCGA, case ${caseId} (NCI Genomic Data Commons, open access)`,
  url: `https://portal.gdc.cancer.gov/files/${fileId}`,
});
const gtex = (sampleId: string): SlideSource => ({
  text: `GTEx, sample ${sampleId} (NCI Imaging Data Commons, CC BY 4.0)`,
  url: 'https://portal.imaging.datacommons.cancer.gov/collections/gtex',
});
const camelyon = (id: string): SlideSource => ({
  text: `CAMELYON16, breast cancer lymph nodes, slide ${id} (CC0)`,
  url: 'https://camelyon16.grand-challenge.org/',
});

const SOURCES: Record<string, SlideSource> = {
  'public/Brain/Glioblastoma.svs': tcga('TCGA-06-0166', 'd9067864-622a-44a4-9688-b3277a37dde7'),
  'public/Brain/Normal brain.svs': gtex('GTEX-1192W-2925'),
  'public/Breast/Invasive ductal carcinoma.svs': tcga('TCGA-AR-A1AO', 'b48a915b-d5a0-4642-a60d-ceb9073efaeb'),
  'public/Breast/Normal breast.svs': tcga('TCGA-E9-A1N5', '4979c7e4-50f1-4752-9adc-3f4f024da4d0'),
  'public/Colon/Adenocarcinoma.svs': tcga('TCGA-AA-3982', '5f586d76-05de-458a-a62c-4989fa79ddcb'),
  'public/Colon/Normal colon.svs': tcga('TCGA-A6-3810', '9998ff7e-2c75-4c7b-af2e-3d64a2dff90a'),
  'public/Kidney/Clear cell renal cell carcinoma.svs': tcga('TCGA-BP-4331', 'b524e75e-0f19-4f06-afdd-ebffb218c6c1'),
  'public/Kidney/Normal kidney.svs': tcga('TCGA-BP-4343', '9be00831-45c8-4686-bace-932d58f5e8fb'),
  'public/Liver/Hepatocellular carcinoma.svs': tcga('TCGA-2Y-A9HA', 'cdefbd5d-a69a-434b-ac7a-0851fe9e88db'),
  'public/Liver/Normal liver.svs': tcga('TCGA-BC-A110', 'c61f4bc8-e53a-4459-bad3-313fca9105b9'),
  'public/Lung/Adenocarcinoma.svs': tcga('TCGA-55-A492', '54e51b84-73f7-43d1-87e8-aa91e44205d9'),
  'public/Lung/Squamous cell carcinoma.svs': tcga('TCGA-60-2696', 'b86932d8-8618-445b-98bc-9dfa01f678e0'),
  'public/Lung/Normal lung.svs': tcga('TCGA-44-7671', 'f9a984a3-b4e8-4cf1-b48d-74abde207d0f'),
  'public/Lymph node/Metastasis 1.tif': camelyon('tumor_005'),
  'public/Lymph node/Metastasis 2.tif': camelyon('tumor_016'),
  'public/Lymph node/Metastasis 3.tif': camelyon('tumor_084'),
  'public/Lymph node/Normal lymph node.tif': camelyon('normal_002'),
  'public/Pancreas/Ductal adenocarcinoma.svs': tcga('TCGA-FB-A78T', '80bcfbb1-29f5-405c-bd1c-7c4c7eed37f5'),
  'public/Pancreas/Normal pancreas.svs': tcga('TCGA-FZ-5921', 'dbef743b-70a8-468a-923e-84cbd0862d8f'),
  'public/Prostate/Adenocarcinoma.svs': tcga('TCGA-KK-A7B1', '2ead2dae-18d3-4cfa-a8f7-f00614b40073'),
  'public/Prostate/Normal prostate.svs': tcga('TCGA-EJ-7784', 'e28cd727-00ca-4598-98ae-a48fe9d8e4c6'),
  'public/Skin/Melanoma.svs': tcga('TCGA-BF-A5EP', '1e09b898-e2ce-472d-a856-e2dbe04b9095'),
  'public/Skin/Normal skin.svs': gtex('GTEX-1192W-2625'),
  'public/Skin/Skin sample CMU-1.svs': { text: 'OpenSlide test data, CMU-1', url: 'https://openslide.cs.cmu.edu/download/openslide-testdata/' },
};

const MOVED: Record<string, string> = {
  'public/Skin_CMU_1.svs': 'public/Skin/Skin sample CMU-1.svs',
  'public/breast_tumor_examples/breast_tumor_005.tif': 'public/Lymph node/Metastasis 1.tif',
  'public/breast_tumor_examples/breast_tumor_016.tif': 'public/Lymph node/Metastasis 2.tif',
  'public/breast_tumor_examples/breast_tumor_084.tif': 'public/Lymph node/Metastasis 3.tif',
  'public/breast_tumor_examples/breast_normal_002.tif': 'public/Lymph node/Normal lymph node.tif',
  'public/kidney_fibrosis/Kidney_Fibrosis_HE_001.svs': 'public/Kidney/Fibrosis 1 HE.svs',
  'public/kidney_fibrosis/Kidney_Fibrosis_HE_002.svs': 'public/Kidney/Fibrosis 2 HE.svs',
  'public/kidney_fibrosis/Kidney_Fibrosis_Trichrome_001.svs': 'public/Kidney/Fibrosis 1 trichrome.svs',
  'public/kidney_fibrosis/Kidney_Fibrosis_Trichrome_002.svs': 'public/Kidney/Fibrosis 2 trichrome.svs',
};

export const slideSource = (path: string): SlideSource | undefined => SOURCES[path];

/** The current path of a public slide that was moved; any other path is returned as is. */
export const currentPath = (path: string): string => MOVED[path] ?? path;
