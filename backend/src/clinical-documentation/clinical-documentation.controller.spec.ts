import { Test, TestingModule } from '@nestjs/testing';
import { ClinicalDocumentationController } from './clinical-documentation.controller.js';

describe('ClinicalDocumentationController', () => {
  let controller: ClinicalDocumentationController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClinicalDocumentationController],
    }).compile();

    controller = module.get<ClinicalDocumentationController>(ClinicalDocumentationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
